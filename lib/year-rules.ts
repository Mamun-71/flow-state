import { addDays, dayOf, dayStart, splitByDay } from "@/lib/dates";
import { emotionOf } from "@/lib/emotions";
import { isScheduled } from "@/lib/habit-rules";
import { summarizeMoney, type MoneySummary } from "@/lib/money-rules";
import type { HabitKind, HabitStatus } from "@/lib/database.types";

/** A study day counts from 15 minutes, as on Statistics. */
const STUDY_DAY_SECONDS = 15 * 60;

export type YearInput = {
  sessions: { started_at: string; ended_at: string | null; category_id: string | null }[];
  categories: { id: string; name: string; color: string | null }[];
  /** Null when that module isn't set up. */
  habits: { id: string; name: string; kind: HabitKind; units: string[] | null; days: number; created_at: string }[] | null;
  habitLogs: { habit_id: string; day: string; status: HabitStatus; value: number }[];
  jobs: { apply_date: string; result: string | null }[] | null;
  notes: { day: string; emotion?: string | null; mood?: number | null }[] | null;
  todos: { completed_at: string | null }[] | null;
  money: { entries: { kind: string; amount_poisha: number; fee_poisha: number; category_id: string | null; day: string }[]; categories: { id: string; name: string; color: string | null }[] } | null;
};

export type YearReview = {
  year: number;
  /** The last day counted: Dec 31, or today for the current year. */
  through: string;
  study: {
    totalSeconds: number;
    perMonth: number[];
    bestMonth: number | null;
    bestDay: { day: string; seconds: number } | null;
    studyDays: number;
    longestRun: number;
    topCategories: { name: string; color: string | null; seconds: number; share: number }[];
  };
  habits: { name: string; kind: HabitKind; kept: number; scheduled: number; unitsDone: number; unitsPossible: number }[] | null;
  jobs: { applied: number; passed: number; failed: number; pending: number } | null;
  notes: { notes: number; daysWritten: number; top: { emoji: string; label: string; count: number }[] } | null;
  todosDone: number | null;
  money: MoneySummary | null;
};

/** Everything that happened in one calendar year, across the modules. */
export function buildYearReview(year: number, today: string, input: YearInput, now = new Date()): YearReview {
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const through = today < last ? today : last;
  const inYear = (day: string) => day >= first && day <= through;
  const start = dayStart(first);
  const end = dayStart(`${year + 1}-01-01`);

  // ── Study ──
  const perDay = new Map<string, number>();
  const perCategory = new Map<string, number>();
  let totalSeconds = 0;
  for (const s of input.sessions) {
    for (const part of splitByDay(new Date(s.started_at), s.ended_at ? new Date(s.ended_at) : now, start, end)) {
      perDay.set(part.day, (perDay.get(part.day) ?? 0) + part.seconds);
      totalSeconds += part.seconds;
      if (s.category_id) perCategory.set(s.category_id, (perCategory.get(s.category_id) ?? 0) + part.seconds);
    }
  }
  const perMonth = Array.from({ length: 12 }, () => 0);
  let bestDay: { day: string; seconds: number } | null = null;
  for (const [day, seconds] of perDay) {
    perMonth[Number(day.slice(5, 7)) - 1] += seconds;
    if (!bestDay || seconds > bestDay.seconds) bestDay = { day, seconds: Math.round(seconds) };
  }
  const bestMonthValue = Math.max(...perMonth);
  let studyDays = 0;
  let run = 0;
  let longestRun = 0;
  for (let d = first; d <= through; d = addDays(d, 1)) {
    if ((perDay.get(d) ?? 0) >= STUDY_DAY_SECONDS) {
      studyDays += 1;
      run += 1;
      longestRun = Math.max(longestRun, run);
    } else run = 0;
  }
  const catMeta = new Map(input.categories.map((c) => [c.id, c]));
  const topCategories = [...perCategory]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, seconds]) => ({ name: catMeta.get(id)?.name ?? "Deleted category", color: catMeta.get(id)?.color ?? null, seconds, share: totalSeconds ? seconds / totalSeconds : 0 }));

  // ── Habits ──
  const habits = input.habits
    ? input.habits
        .map((h) => {
          const logs = new Map(input.habitLogs.filter((l) => l.habit_id === h.id && inYear(l.day)).map((l) => [l.day, l]));
          const from = dayOf(h.created_at) > first ? dayOf(h.created_at) : first;
          let scheduled = 0;
          let kept = 0;
          let unitsDone = 0;
          for (let d = from; d <= through; d = addDays(d, 1)) {
            if (!isScheduled(h.days, d)) continue;
            const log = logs.get(d);
            if (log?.status === "rest") continue;
            scheduled += 1;
            if (log?.status === "kept") kept += 1;
            if (h.kind === "units" && log) unitsDone += log.value;
          }
          return { name: h.name, kind: h.kind, kept, scheduled, unitsDone, unitsPossible: h.kind === "units" ? scheduled * (h.units?.length ?? 0) : 0 };
        })
        .filter((h) => h.scheduled > 0)
        .sort((a, b) => b.kept - a.kept)
    : null;

  // ── Jobs ──
  const jobs = input.jobs
    ? input.jobs
        .filter((j) => inYear(j.apply_date))
        .reduce(
          (a, j) => {
            a.applied += 1;
            if (j.result === "pass") a.passed += 1;
            else if (j.result === "fail") a.failed += 1;
            else a.pending += 1;
            return a;
          },
          { applied: 0, passed: 0, failed: 0, pending: 0 },
        )
    : null;

  // ── Notes ──
  let notes: YearReview["notes"] = null;
  if (input.notes) {
    const yearNotes = input.notes.filter((n) => inYear(n.day));
    const count = new Map<string, { emoji: string; label: string; count: number }>();
    for (const n of yearNotes) {
      const e = emotionOf(n);
      if (!e) continue;
      const row = count.get(e.value) ?? { emoji: e.emoji, label: e.label, count: 0 };
      row.count += 1;
      count.set(e.value, row);
    }
    notes = {
      notes: yearNotes.length,
      daysWritten: new Set(yearNotes.map((n) => n.day)).size,
      top: [...count.values()].sort((a, b) => b.count - a.count).slice(0, 3),
    };
  }

  return {
    year,
    through,
    study: { totalSeconds, perMonth, bestMonth: bestMonthValue > 0 ? perMonth.indexOf(bestMonthValue) : null, bestDay, studyDays, longestRun, topCategories },
    habits,
    jobs,
    notes,
    todosDone: input.todos ? input.todos.filter((t) => t.completed_at && inYear(dayOf(t.completed_at))).length : null,
    money: input.money ? summarizeMoney(input.money.entries.filter((e) => inYear(e.day)), input.money.categories, 5) : null,
  };
}
