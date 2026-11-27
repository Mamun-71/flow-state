import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays, dayStart, formatDate, splitByDay, weekStart } from "@/lib/dates";
import { getUpcomingExams, type UpcomingExam } from "@/lib/jobs";

/** A day counts toward the streak with at least this much study. */
export const STREAK_MIN_SECONDS = 30 * 60;
/** How far back the streak and "best streak" look. */
const LOOKBACK_DAYS = 180;

export type PrepPulse = {
  streak: {
    current: number;
    best: number;
    /** Today already has 30m+ (the streak is safe for today). */
    todayCounts: boolean;
    todaySeconds: number;
    /** The last 14 days, oldest first: seconds studied each day. */
    recent: { date: string; seconds: number }[];
  };
  week: {
    /** Friday to Thursday of this week. */
    days: { date: string; label: string; seconds: number; isToday: boolean; isFuture: boolean }[];
    totalSeconds: number;
    /** Last week, up to the same weekday, for a fair comparison. */
    lastWeekSeconds: number;
    subjects: { id: string; name: string; color: string | null; seconds: number }[];
  };
  exams: UpcomingExam[];
};

type Row = {
  started_at: string;
  ended_at: string | null;
  task: { category: { id: string; name: string; color: string | null } | null } | null;
};

export async function getPrepPulse(today: string): Promise<PrepPulse> {
  const supabase = await createClient();
  const from = dayStart(addDays(today, -LOOKBACK_DAYS));
  const end = dayStart(addDays(today, 1));
  const thisWeek = weekStart(today);

  const [sessionsRes, exams] = await Promise.all([
    supabase
      .from("time_sessions")
      .select("started_at, ended_at, task:tasks(category:categories(id, name, color))")
      .lt("started_at", end.toISOString())
      .or(`ended_at.is.null,ended_at.gt.${from.toISOString()}`),
    getUpcomingExams(today),
  ]);
  if (sessionsRes.error) throw sessionsRes.error;

  const now = new Date();
  const perDay = new Map<string, number>();
  const perSubject = new Map<string, { id: string; name: string; color: string | null; seconds: number }>();
  for (const s of (sessionsRes.data ?? []) as unknown as Row[]) {
    const sEnd = s.ended_at ? new Date(s.ended_at) : now;
    for (const part of splitByDay(new Date(s.started_at), sEnd, from, end)) {
      perDay.set(part.day, (perDay.get(part.day) ?? 0) + part.seconds);
      if (part.day >= thisWeek && s.task?.category) {
        const c = s.task.category;
        const row = perSubject.get(c.id) ?? { ...c, seconds: 0 };
        row.seconds += part.seconds;
        perSubject.set(c.id, row);
      }
    }
  }

  // ── Streak ────────────────────────────────────────────────
  const counts = (d: string) => (perDay.get(d) ?? 0) >= STREAK_MIN_SECONDS;
  const todayCounts = counts(today);
  let current = 0;
  // Today still in progress: a streak through yesterday is alive.
  for (let d = todayCounts ? today : addDays(today, -1); counts(d); d = addDays(d, -1)) current++;
  let best = 0;
  let run = 0;
  for (let i = LOOKBACK_DAYS; i >= 0; i--) {
    run = counts(addDays(today, -i)) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  const recent = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(today, i - 13);
    return { date, seconds: perDay.get(date) ?? 0 };
  });

  // ── This week (Friday → Thursday) vs last week to the same weekday ─
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(thisWeek, i);
    return {
      date,
      label: formatDate(date, "EEEEE"),
      seconds: perDay.get(date) ?? 0,
      isToday: date === today,
      isFuture: date > today,
    };
  });
  const elapsed = days.filter((d) => !d.isFuture).length;
  let lastWeekSeconds = 0;
  for (let i = 0; i < elapsed; i++) lastWeekSeconds += perDay.get(addDays(thisWeek, i - 7)) ?? 0;

  return {
    streak: { current, best: Math.max(best, current), todayCounts, todaySeconds: perDay.get(today) ?? 0, recent },
    week: {
      days,
      totalSeconds: days.reduce((s, d) => s + d.seconds, 0),
      lastWeekSeconds,
      subjects: [...perSubject.values()].sort((a, b) => b.seconds - a.seconds),
    },
    exams,
  };
}
