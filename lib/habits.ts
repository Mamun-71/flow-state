import "server-only";
import { createClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/data";
import { addDays, dayOf, weekStart } from "@/lib/dates";
import { habitStats, type HabitStats } from "@/lib/habit-rules";
import type { Habit, HabitLog } from "@/lib/database.types";

export type HabitView = Habit & {
  /** Check-ins for the last ~40 days, by day. */
  logs: Record<string, Pick<HabitLog, "status" | "value" | "detail">>;
  stats: HabitStats;
};

export type HabitsOverview =
  | { ready: false; script: "007_habits.sql" | "010_habit_kinds_emotions.sql" }
  | { ready: true; active: HabitView[]; archived: HabitView[] };

/** True when the habits tables don't exist yet (supabase/007_habits.sql not run). */
function missingTable(error: { code?: string } | null) {
  return error?.code === "PGRST205" || error?.code === "42P01";
}

/** Every habit with its recent check-ins, streaks and this week's totals. */
export async function getHabitsOverview(today: string): Promise<HabitsOverview> {
  const supabase = await createClient();
  const habitsRes = await supabase.from("habits").select("*").order("sort_order").order("created_at");
  if (missingTable(habitsRes.error)) return { ready: false, script: "007_habits.sql" };
  if (habitsRes.error) throw habitsRes.error;
  // The new kinds (Do by unit / check) need 010; until then the old rows can't be read right.
  const upgraded = await supabase.from("habits").select("units").limit(1);
  if (upgraded.error) return { ready: false, script: "010_habit_kinds_emotions.sql" };
  const habits = habitsRes.data;
  if (habits.length === 0) return { ready: true, active: [], archived: [] };

  // Two years is plenty for streaks and totals.
  const from = addDays(today, -730);
  const logs = await readAll<HabitLog>((a, b) =>
    supabase.from("habit_logs").select("*").gte("day", from).order("day").range(a, b),
  );

  const byHabit = new Map<string, Map<string, HabitLog>>();
  for (const log of logs) {
    const m = byHabit.get(log.habit_id) ?? new Map<string, HabitLog>();
    m.set(log.day, log);
    byHabit.set(log.habit_id, m);
  }

  const recentFrom = addDays(today, -40);
  const week = weekStart(today);
  const views = habits.map((h): HabitView => {
    const m = byHabit.get(h.id) ?? new Map<string, HabitLog>();
    const recent: HabitView["logs"] = {};
    for (const [day, log] of m) if (day >= recentFrom) recent[day] = { status: log.status, value: log.value, detail: log.detail };
    return { ...h, logs: recent, stats: habitStats(h, m, today, dayOf(h.created_at), week) };
  });

  return {
    ready: true,
    active: views.filter((h) => !h.archived_at),
    archived: views.filter((h) => h.archived_at),
  };
}
