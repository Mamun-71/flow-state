import { describe, expect, it } from "vitest";
import { addDays, calendarYears, diffDays, formatDayLabel, isDateStr, parseCalendarYear, statsHref, weekStart } from "@/lib/dates";
import { formatClock, formatDuration, formatMinutesLong, parseDuration } from "@/lib/time";

describe("calendar math", () => {
  it("adds days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29"); // leap year
  });

  it("counts whole days between dates", () => {
    expect(diffDays("2026-12-10", "2026-12-01")).toBe(9);
    expect(diffDays("2026-12-01", "2026-12-10")).toBe(-9);
  });

  it("only accepts real yyyy-MM-dd dates", () => {
    expect(isDateStr("2026-12-10")).toBe(true);
    expect(isDateStr("2026-13-01")).toBe(false);
    expect(isDateStr("10-12-2026")).toBe(false);
    expect(isDateStr(20261210)).toBe(false);
  });
});

describe("weekStart (weeks run Friday to Thursday)", () => {
  it("goes back to the Friday of the same week", () => {
    expect(weekStart("2026-12-10")).toBe("2026-12-04"); // Thursday
    expect(weekStart("2026-12-06")).toBe("2026-12-04"); // Sunday
  });

  it("returns the day itself on a Friday", () => {
    expect(weekStart("2026-12-04")).toBe("2026-12-04");
  });

  it("starts a new week on the next Friday", () => {
    expect(weekStart("2026-12-11")).toBe("2026-12-11");
  });
});

describe("formatDayLabel", () => {
  const today = "2026-12-10";
  it("uses words for the days around today", () => {
    expect(formatDayLabel("2026-12-10", today)).toBe("Today");
    expect(formatDayLabel("2026-12-09", today)).toBe("Yesterday");
    expect(formatDayLabel("2026-12-11", today)).toBe("Tomorrow");
  });
  it("shows the weekday and date otherwise", () => {
    expect(formatDayLabel("2026-12-14", today)).toBe("Mon, 14 Dec");
  });
});

describe("durations", () => {
  it("formats minutes as hours and minutes", () => {
    expect(formatMinutesLong(90)).toBe("1h 30m");
    expect(formatMinutesLong(120)).toBe("2h");
    expect(formatMinutesLong(45)).toBe("45m");
    expect(formatMinutesLong(-5)).toBe("0m");
  });

  it("formats live totals with seconds", () => {
    expect(formatDuration(4265)).toBe("1h 11m 05s");
    expect(formatDuration(663)).toBe("11m 03s");
    expect(formatDuration(45)).toBe("45s");
  });

  it("formats a timer clock", () => {
    expect(formatClock(3725)).toBe("1:02:05");
    expect(formatClock(125)).toBe("2:05");
  });

  it("reads every way of typing a duration", () => {
    for (const input of ["1:30", "01:30", "1h30", "1h 30m", "1.5h", "90m", "90"]) {
      expect(parseDuration(input), input).toBe(90);
    }
  });

  it("rejects what isn't a duration", () => {
    expect(parseDuration("")).toBeNull();
    expect(parseDuration("1:75")).toBeNull();
    expect(parseDuration("an hour")).toBeNull();
  });
});

describe("study calendar years", () => {
  it("offers 2026 to 2030, and keeps going after 2030", () => {
    expect(calendarYears("2026-12-15")).toEqual([2026, 2027, 2028, 2029, 2030]);
    expect(calendarYears("2031-03-01").at(-1)).toBe(2031);
  });

  it("accepts only those years, otherwise the current one (undefined)", () => {
    expect(parseCalendarYear("2028", "2026-12-15")).toBe(2028);
    expect(parseCalendarYear("2019", "2026-12-15")).toBeUndefined();
    expect(parseCalendarYear(undefined, "2026-12-15")).toBeUndefined();
  });

  it("keeps only non-default choices in the address", () => {
    expect(statsHref(0, undefined)).toBe("/stats");
    expect(statsHref(30, undefined)).toBe("/stats?period=30");
    expect(statsHref(0, 2028)).toBe("/stats?year=2028");
    expect(statsHref(7, 2027)).toBe("/stats?period=7&year=2027");
  });
});
