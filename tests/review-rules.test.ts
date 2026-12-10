import { describe, expect, it } from "vitest";
import { compareText, habitWeek, reviewWeek, weekLabel } from "@/lib/review-rules";
import { EVERY_DAY } from "@/lib/habit-rules";
import type { HabitStatus } from "@/lib/database.types";

const today = "2026-12-10"; // Thursday; this week is Fri 4 – Thu 10 Dec

describe("reviewWeek", () => {
  it("defaults to the last finished week", () => {
    expect(reviewWeek(undefined, today)).toEqual({ start: "2026-11-27", end: "2026-12-03", prevStart: "2026-11-20", current: false, elapsed: 7, next: "2026-12-04" });
  });

  it("picks the week any day falls in", () => {
    expect(reviewWeek("2026-11-01", today).start).toBe("2026-10-30");
  });

  it("knows the current week is still in progress", () => {
    const w = reviewWeek("2026-12-06", today);
    expect(w).toMatchObject({ start: "2026-12-04", current: true, elapsed: 7, next: null });
    expect(reviewWeek("2026-12-04", "2026-12-05").elapsed).toBe(2);
  });

  it("never goes past the current week", () => {
    expect(reviewWeek("2027-02-01", today).start).toBe("2026-12-04");
  });

  it("ignores values that aren't dates", () => {
    expect(reviewWeek("last-week", today).start).toBe("2026-11-27");
    expect(reviewWeek(["2026-12-01"], today).start).toBe("2026-11-27");
  });
});

describe("weekLabel", () => {
  it("is short within a month", () => {
    expect(weekLabel("2026-12-04", "2026-12-10")).toBe("4 – 10 Dec 2026");
  });
  it("names both months across a month boundary", () => {
    expect(weekLabel("2026-11-27", "2026-12-03")).toBe("27 Nov – 3 Dec 2026");
  });
  it("names both years across a new year", () => {
    expect(weekLabel("2026-12-25", "2026-12-31")).toBe("25 – 31 Dec 2026");
    expect(weekLabel("2027-12-31", "2028-01-06")).toBe("31 Dec 2027 – 6 Jan 2028");
  });
});

describe("compareText", () => {
  it("says how much more or less", () => {
    expect(compareText(120, 100)).toBe("20% more than the week before");
    expect(compareText(75, 100)).toBe("25% less than the week before");
    expect(compareText(100, 100)).toBe("About the same as the week before");
  });
  it("compares a week in progress with the same days last week", () => {
    expect(compareText(50, 100, true)).toBe("50% less than the same days last week");
  });
  it("handles an empty week before", () => {
    expect(compareText(30, 0)).toBe("None the week before");
    expect(compareText(0, 0)).toBe("None this week or the week before");
  });
});

describe("habitWeek", () => {
  const start = "2026-12-04";
  const logs = (m: Record<string, HabitStatus>) => (d: string) => m[d];

  it("counts kept days against scheduled days", () => {
    const w = habitWeek({ days: EVERY_DAY, createdDay: "2026-01-01" }, logs({ "2026-12-04": "kept", "2026-12-05": "kept", "2026-12-06": "missed", "2026-12-07": "rest" }), start, "2026-12-14");
    expect(w.kept).toBe(2);
    expect(w.scheduled).toBe(7); // the 3 unmarked days are past the edit window
    expect(w.marks.map((m) => m.mark)).toEqual(["kept", "kept", "missed", "rest", "none", "none", "none"]);
  });

  it("doesn't count days still open for marking, or in the future", () => {
    const w = habitWeek({ days: EVERY_DAY, createdDay: "2026-01-01" }, logs({ "2026-12-04": "kept" }), start, "2026-12-06");
    expect(w.marks.map((m) => m.mark)).toEqual(["kept", "open", "open", "future", "future", "future", "future"]);
    expect(w).toMatchObject({ kept: 1, scheduled: 1 });
  });

  it("skips days off the schedule and before the habit existed", () => {
    const fridaysOnly = 1 << 5;
    const w = habitWeek({ days: fridaysOnly, createdDay: "2026-01-01" }, logs({ "2026-12-04": "kept" }), start, "2026-12-20");
    expect(w).toMatchObject({ kept: 1, scheduled: 1 });
    const fresh = habitWeek({ days: EVERY_DAY, createdDay: "2026-12-09" }, logs({}), start, "2026-12-20");
    expect(fresh.marks.slice(0, 5).every((m) => m.mark === "off")).toBe(true);
    expect(fresh.scheduled).toBe(2);
  });
});
