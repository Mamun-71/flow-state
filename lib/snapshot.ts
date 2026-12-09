import "server-only";
import { createClient } from "@/lib/supabase/server";
import { missingTable } from "@/lib/modules-data";
import { isScheduled } from "@/lib/habit-rules";
import { dayStart, addDays } from "@/lib/dates";

/** One line per module for the Today page. A module whose tables don't exist yet is null. */
export type DaySnapshot = {
  habits: { kept: number; due: number } | null;
  todo: { open: number; overdue: number; doneToday: number } | null;
  money: { spentToday: number } | null;
  note: { written: boolean; mood: number | null } | null;
};

export async function getDaySnapshot(today: string): Promise<DaySnapshot> {
  const supabase = await createClient();
  const startIso = dayStart(today).toISOString();
  const endIso = dayStart(addDays(today, 1)).toISOString();

  const [habits, logs, todos, doneToday, entries, note] = await Promise.all([
    supabase.from("habits").select("id, days").is("archived_at", null),
    supabase.from("habit_logs").select("habit_id, status").eq("day", today),
    supabase.from("todos").select("due_date").is("completed_at", null).lte("due_date", today),
    supabase.from("todos").select("id", { count: "exact", head: true }).gte("completed_at", startIso).lt("completed_at", endIso),
    supabase.from("money_entries").select("kind, amount_poisha, fee_poisha").eq("day", today).neq("kind", "income"),
    supabase.from("notes").select("mood, body").eq("day", today).limit(5),
  ]);

  let habitsPart: DaySnapshot["habits"] = null;
  if (!missingTable(habits.error) && !habits.error && !logs.error) {
    const due = habits.data.filter((h) => isScheduled(h.days, today));
    const keptIds = new Set(logs.data.filter((l) => l.status === "kept").map((l) => l.habit_id));
    habitsPart = { due: due.length, kept: due.filter((h) => keptIds.has(h.id)).length };
  }

  const todoPart: DaySnapshot["todo"] =
    missingTable(todos.error) || todos.error
      ? null
      : { open: todos.data.length, overdue: todos.data.filter((t) => t.due_date! < today).length, doneToday: doneToday.count ?? 0 };

  const moneyPart: DaySnapshot["money"] =
    missingTable(entries.error) || entries.error
      ? null
      : { spentToday: entries.data.reduce((s, e) => s + (e.kind === "expense" ? e.amount_poisha : e.fee_poisha), 0) };

  const notePart: DaySnapshot["note"] =
    missingTable(note.error) || note.error
      ? null
      : { written: note.data.some((n) => n.body.trim().length > 0), mood: note.data.find((n) => n.mood)?.mood ?? null };

  return { habits: habitsPart, todo: todoPart, money: moneyPart, note: notePart };
}
