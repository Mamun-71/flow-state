import { splitByDay } from "@/lib/dates";

export type StudyDayTask = { id: string; title: string; category: string; color: string | null; subcategory: string | null; seconds: number; sittings: number };
export type StudyDay = { day: string; totalSeconds: number; sittings: number; first: string | null; last: string | null; tasks: StudyDayTask[] };

export type StudyDaySession = {
  started_at: string;
  ended_at: string | null;
  task: { id: string; title: string; category: { name: string; color: string | null } | null; subcategory: { name: string } | null } | null;
};

/**
 * One day's study, grouped by task, most time first. Only the part of each session that
 * falls on the day counts (a session past midnight is split), and a running one counts up to now.
 */
export function studyDay(day: string, dayStartAt: Date, dayEndAt: Date, sessions: StudyDaySession[], now = new Date()): StudyDay {
  const tasks = new Map<string, StudyDayTask>();
  let totalSeconds = 0;
  let sittings = 0;
  let first: string | null = null;
  let last: string | null = null;

  for (const s of sessions) {
    const start = new Date(s.started_at);
    const end = s.ended_at ? new Date(s.ended_at) : now;
    const seconds = splitByDay(start, end, dayStartAt, dayEndAt).reduce((a, p) => a + p.seconds, 0);
    if (seconds <= 0) continue;
    totalSeconds += seconds;
    sittings += 1;
    const from = new Date(Math.max(start.getTime(), dayStartAt.getTime())).toISOString();
    const to = new Date(Math.min(end.getTime(), dayEndAt.getTime())).toISOString();
    if (!first || from < first) first = from;
    if (!last || to > last) last = to;

    const key = s.task?.id ?? "none";
    const row = tasks.get(key) ?? {
      id: key,
      title: s.task?.title ?? "Deleted task",
      category: s.task?.category?.name ?? "No category",
      color: s.task?.category?.color ?? null,
      subcategory: s.task?.subcategory?.name ?? null,
      seconds: 0,
      sittings: 0,
    };
    row.seconds += seconds;
    row.sittings += 1;
    tasks.set(key, row);
  }

  return { day, totalSeconds, sittings, first, last, tasks: [...tasks.values()].sort((a, b) => b.seconds - a.seconds) };
}
