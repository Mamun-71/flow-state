import { addDays } from "@/lib/dates";

/** A day counts toward the study streak with at least this much study. Shared by server and browser. */
export const STREAK_MIN_SECONDS = 30 * 60;

/**
 * Study streaks between two days (inclusive, "yyyy-MM-dd").
 * - `current`: days in a row ending on `end`. The last day is still in progress, so a
 *   streak that runs through the day before `end` is still alive.
 * - `best`: the longest run in the range (never shorter than `current`).
 * - `endCounts`: the last day already has enough study.
 */
export function studyStreaks(secondsOn: (day: string) => number, start: string, end: string, minSeconds = STREAK_MIN_SECONDS) {
  const counts = (day: string) => secondsOn(day) >= minSeconds;
  const endCounts = counts(end);
  let current = 0;
  for (let d = endCounts ? end : addDays(end, -1); d >= start && counts(d); d = addDays(d, -1)) current++;
  let best = 0;
  let run = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    run = counts(d) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current, best: Math.max(best, current), endCounts };
}
