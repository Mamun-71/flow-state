import { addDays, diffDays, formatDate, isDateStr, weekStart } from "@/lib/dates";
import { canEditDay, isScheduled, type DayMark } from "@/lib/habit-rules";
import type { HabitStatus } from "@/lib/database.types";

/** The week a review covers: Friday to Thursday, plus the week before it for comparison. */
export type ReviewWeek = {
  start: string;
  end: string;
  prevStart: string;
  /** This week, still in progress. */
  current: boolean;
  /** Days of the week that have happened (7 for a finished week). */
  elapsed: number;
  /** The following week's Friday, or null when this is the current week. */
  next: string | null;
};

/**
 * Which week to review. Any day picks the week it falls in; nothing (or a bad value)
 * means the last finished week, since a review is about a week that's over.
 * Future weeks fall back to the current one.
 */
export function reviewWeek(param: unknown, today: string): ReviewWeek {
  const thisWeek = weekStart(today);
  let start = isDateStr(param) ? weekStart(param) : addDays(thisWeek, -7);
  if (start > thisWeek) start = thisWeek;
  const current = start === thisWeek;
  return {
    start,
    end: addDays(start, 6),
    prevStart: addDays(start, -7),
    current,
    elapsed: current ? diffDays(today, start) + 1 : 7,
    next: current ? null : addDays(start, 7),
  };
}

/** "4 – 10 Dec 2026", "27 Nov – 3 Dec 2026", "29 Dec 2026 – 4 Jan 2027". */
export function weekLabel(start: string, end: string): string {
  if (start.slice(0, 4) !== end.slice(0, 4)) return `${formatDate(start, "d MMM yyyy")} – ${formatDate(end, "d MMM yyyy")}`;
  if (start.slice(0, 7) !== end.slice(0, 7)) return `${formatDate(start, "d MMM")} – ${formatDate(end, "d MMM yyyy")}`;
  return `${formatDate(start, "d")} – ${formatDate(end, "d MMM yyyy")}`;
}

/** How this week compares with the one before, in words. `partial` = this week isn't over yet. */
export function compareText(current: number, previous: number, partial = false): string {
  const than = partial ? "the same days last week" : "the week before";
  if (previous === 0) return current === 0 ? `None this week or ${than}` : `None ${than}`;
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return `About the same as ${than}`;
  return pct > 0 ? `${pct}% more than ${than}` : `${-pct}% less than ${than}`;
}

export type HabitWeek = { kept: number; scheduled: number; marks: { day: string; mark: DayMark | "future" }[] };

/**
 * One habit across the review week. A day counts as scheduled once it has passed (or is marked),
 * so an unmarked today doesn't count against you; days before the habit existed don't count either.
 */
export function habitWeek(
  habit: { days: number; createdDay: string },
  statusOn: (day: string) => HabitStatus | undefined,
  start: string,
  today: string,
): HabitWeek {
  let kept = 0;
  let scheduled = 0;
  const marks = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i);
    if (day > today) return { day, mark: "future" as const };
    if (day < habit.createdDay || !isScheduled(habit.days, day)) return { day, mark: "off" as const };
    const status = statusOn(day);
    if (!status && canEditDay(day, today)) return { day, mark: "open" as const };
    scheduled += 1;
    if (status === "kept") kept += 1;
    return { day, mark: status ?? ("none" as const) };
  });
  return { kept, scheduled, marks };
}
