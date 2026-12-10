import { describe, expect, it } from "vitest";
import { STREAK_MIN_SECONDS, studyStreaks } from "@/lib/streak";

/** Seconds studied per day, from a plain object; missing days are 0. */
const from = (days: Record<string, number>) => (d: string) => days[d] ?? 0;
const H = 3600;

describe("studyStreaks", () => {
  const start = "2026-12-01";
  const end = "2026-12-10";

  it("counts days in a row ending today", () => {
    const s = studyStreaks(from({ "2026-12-08": H, "2026-12-09": H, "2026-12-10": H }), start, end);
    expect(s).toEqual({ current: 3, best: 3, endCounts: true });
  });

  it("keeps the streak alive while today is still in progress", () => {
    const s = studyStreaks(from({ "2026-12-08": H, "2026-12-09": H }), start, end);
    expect(s.current).toBe(2);
    expect(s.endCounts).toBe(false);
  });

  it("drops to zero once a whole day is missed", () => {
    const s = studyStreaks(from({ "2026-12-07": H, "2026-12-08": H }), start, end);
    expect(s.current).toBe(0);
    expect(s.best).toBe(2);
  });

  it("remembers the longest run even after a gap", () => {
    const days = { "2026-12-01": H, "2026-12-02": H, "2026-12-03": H, "2026-12-04": H, "2026-12-05": H, "2026-12-09": H, "2026-12-10": H };
    expect(studyStreaks(from(days), start, end)).toEqual({ current: 2, best: 5, endCounts: true });
  });

  it("needs at least 30 minutes for a day to count", () => {
    expect(STREAK_MIN_SECONDS).toBe(30 * 60);
    expect(studyStreaks(from({ "2026-12-10": STREAK_MIN_SECONDS - 1 }), start, end).endCounts).toBe(false);
    expect(studyStreaks(from({ "2026-12-10": STREAK_MIN_SECONDS }), start, end).endCounts).toBe(true);
  });

  it("uses a custom minimum when given one", () => {
    expect(studyStreaks(from({ "2026-12-10": 900 }), start, end, 15 * 60).current).toBe(1);
  });

  it("never counts days before the start of the range", () => {
    const every = () => H;
    expect(studyStreaks(every, "2026-12-08", "2026-12-10")).toEqual({ current: 3, best: 3, endCounts: true });
  });

  it("handles a streak that crosses a month boundary", () => {
    const s = studyStreaks(from({ "2026-11-30": H, "2026-12-01": H }), "2026-11-25", "2026-12-01");
    expect(s.current).toBe(2);
  });
});
