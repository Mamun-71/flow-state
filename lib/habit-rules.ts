import type { HabitKind, HabitStatus } from "@/lib/database.types";
import { addDays, diffDays } from "@/lib/dates";

/** The five daily prayers: the ready-made "Do by unit" habit. */
export const PRAYER_UNITS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
/** Most units a "Do by unit" habit can have. */
export const MAX_UNITS = 12;

/** A unit habit's check-in: which units (by position) are done. */
export type UnitDetail = { done?: number[] };

export const HABIT_KINDS: { value: HabitKind; label: string; text: string }[] = [
  { value: "units", label: "Do by unit", text: "Several parts a day, each ticked: five prayers, 8 glasses of water" },
  { value: "check", label: "Do by check", text: "Once a day: Done or Missed" },
  { value: "avoid", label: "Avoid", text: "Something to stay away from: each day Won or Lost" },
];

/** A day can be marked today and up to this many days back (people forget at night). */
export const EDIT_WINDOW_DAYS = 2;
/** Planned days off per habit per month that don't break a streak. */
export const REST_DAYS_PER_MONTH = 2;

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const EVERY_DAY = 127;

export function weekdayOf(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
}

export function isScheduled(days: number, day: string): boolean {
  return (days & (1 << weekdayOf(day))) !== 0;
}

export function daysLabel(days: number): string {
  if (days === EVERY_DAY) return "Every day";
  if (days === 0b0111110) return "Mon–Fri";
  return WEEKDAYS.filter((_, i) => days & (1 << i)).join(", ");
}

export function canEditDay(day: string, today: string): boolean {
  const back = diffDays(today, day);
  return back >= 0 && back <= EDIT_WINDOW_DAYS;
}

/** The done units, cleaned: in range, no repeats, in order. */
export function doneUnits(detail: UnitDetail | null | undefined, count: number): number[] {
  const done = Array.isArray(detail?.done) ? detail.done : [];
  return [...new Set(done.filter((i) => Number.isInteger(i) && i >= 0 && i < count))].sort((a, b) => a - b);
}

/**
 * The status a check-in means for its habit. Returns null when nothing is marked
 * (the log should then be removed).
 */
export function statusFor(
  kind: HabitKind,
  unitCount: number,
  entry: { done?: number[]; checked?: boolean; clean?: boolean },
): { status: HabitStatus; value: number; detail: UnitDetail } | null {
  if (kind === "units") {
    const done = doneUnits({ done: entry.done }, unitCount);
    if (done.length === 0) return null;
    return { status: done.length === unitCount ? "kept" : "partial", value: done.length, detail: { done } };
  }
  if (kind === "avoid") {
    if (entry.clean === undefined) return null;
    return entry.clean ? { status: "kept", value: 0, detail: {} } : { status: "missed", value: 1, detail: {} };
  }
  return entry.checked ? { status: "kept", value: 1, detail: {} } : null;
}

export type DayMark = HabitStatus | "open" | "off" | "none";

export type HabitStats = {
  /** Kept days in a row. Rest days, partial days and days off schedule don't break it. */
  current: number;
  best: number;
  /** Every kept day since the habit was created. */
  keptDays: number;
  /** Scheduled days from creation to today (or yesterday if today is still open). */
  scheduledDays: number;
  /** The last 30 days, oldest first. */
  recent: { day: string; mark: DayMark }[];
  /** This week (Friday → today). */
  /** Units done and possible apply to "Do by unit" habits. */
  week: { kept: number; scheduled: number; units: number; unitsPossible: number };
  restUsedThisMonth: number;
};

/**
 * Streaks and totals for one habit. A recent day that isn't marked yet (inside the
 * edit window) is "open": it neither counts nor breaks the streak.
 */
export function habitStats(
  habit: { kind: HabitKind; days: number; created_at: string; units?: string[] | null },
  logs: Map<string, { status: HabitStatus; value: number }>,
  today: string,
  createdDay: string,
  weekStartDay: string,
): HabitStats {
  let run = 0;
  let best = 0;
  let keptDays = 0;
  let scheduledDays = 0;
  const start = createdDay < addDays(today, -730) ? addDays(today, -730) : createdDay;
  for (let d = start; d <= today; d = addDays(d, 1)) {
    if (!isScheduled(habit.days, d)) continue;
    const log = logs.get(d);
    if (log?.status === "kept") {
      run += 1;
      keptDays += 1;
      scheduledDays += 1;
      best = Math.max(best, run);
    } else if (log?.status === "rest" || log?.status === "partial") {
      scheduledDays += 1;
    } else if (!log && canEditDay(d, today)) {
      // Still open: nothing yet.
    } else {
      scheduledDays += 1;
      run = 0;
    }
  }

  const recent = Array.from({ length: 30 }, (_, i) => {
    const day = addDays(today, i - 29);
    const log = logs.get(day);
    let mark: DayMark = "none";
    if (day < createdDay || !isScheduled(habit.days, day)) mark = "off";
    else if (log) mark = log.status;
    else if (canEditDay(day, today)) mark = "open";
    return { day, mark };
  });

  const week = { kept: 0, scheduled: 0, units: 0, unitsPossible: 0 };
  for (let d = weekStartDay; d <= today; d = addDays(d, 1)) {
    if (d < createdDay || !isScheduled(habit.days, d)) continue;
    const log = logs.get(d);
    week.scheduled += 1;
    if (log?.status === "kept") week.kept += 1;
    if (habit.kind === "units") {
      week.unitsPossible += habit.units?.length ?? 0;
      if (log && log.status !== "rest") week.units += log.value;
    }
  }

  const month = today.slice(0, 7);
  let restUsedThisMonth = 0;
  for (const [day, log] of logs) if (log.status === "rest" && day.startsWith(month)) restUsedThisMonth += 1;

  return { current: run, best, keptDays, scheduledDays, recent, week, restUsedThisMonth };
}

export type UnitTally = { name: string; done: number; possible: number };

/**
 * For a "Do by unit" habit: how often each unit was done over the last `window` days.
 * Counts scheduled days since the habit began, but not rest days or days still open
 * (inside the edit window with nothing marked). Most missed first.
 */
export function unitTally(
  units: string[],
  days: number,
  logs: Record<string, { status: HabitStatus; detail?: unknown } | undefined>,
  today: string,
  createdDay: string,
  window = 30,
): UnitTally[] {
  const tally = units.map((name) => ({ name, done: 0, possible: 0 }));
  for (let i = window - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    if (day < createdDay || !isScheduled(days, day)) continue;
    const log = logs[day];
    if (log?.status === "rest") continue;
    if (!log && canEditDay(day, today)) continue;
    const done = new Set(doneUnits(log?.detail as UnitDetail | null | undefined, units.length));
    tally.forEach((t, u) => {
      t.possible += 1;
      if (done.has(u)) t.done += 1;
    });
  }
  return tally.sort((a, b) => a.done / (a.possible || 1) - b.done / (b.possible || 1));
}
