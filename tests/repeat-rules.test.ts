import { describe, expect, it } from "vitest";
import { advance, dueDates, nextDue, ordinal, repeatLabel } from "@/lib/repeat-rules";

describe("advance", () => {
  it("moves by a day, a week, a month or a year", () => {
    expect(advance("2026-12-10", "daily")).toBe("2026-12-11");
    expect(advance("2026-12-10", "weekly")).toBe("2026-12-17");
    expect(advance("2026-12-10", "monthly")).toBe("2027-01-10");
    expect(advance("2026-12-10", "yearly")).toBe("2027-12-10");
  });

  it("clamps to short months but comes back to the anchor day", () => {
    expect(advance("2027-01-31", "monthly")).toBe("2027-02-28");
    expect(advance("2027-02-28", "monthly", 31)).toBe("2027-03-31");
    expect(advance("2027-03-31", "monthly", 31)).toBe("2027-04-30");
    expect(advance("2028-01-31", "monthly")).toBe("2028-02-29");
  });

  it("handles 29 February in yearly repeats", () => {
    expect(advance("2028-02-29", "yearly")).toBe("2029-02-28");
    expect(advance("2031-02-28", "yearly", 29)).toBe("2032-02-29");
  });
});

describe("nextDue", () => {
  const today = "2026-12-10";
  it("is the next repeat after the due date", () => {
    expect(nextDue("2026-12-10", "weekly", today)).toBe("2026-12-17");
    expect(nextDue("2026-12-05", "monthly", today)).toBe("2027-01-05");
  });
  it("skips ahead past today when done late", () => {
    expect(nextDue("2026-12-01", "daily", today)).toBe("2026-12-11");
    expect(nextDue("2026-11-20", "weekly", today)).toBe("2026-12-11");
  });
  it("is early-done friendly: a daily done ahead of time moves one day on", () => {
    expect(nextDue("2026-12-12", "daily", today)).toBe("2026-12-13");
  });
  it("starts from today when there's no due date", () => {
    expect(nextDue(null, "weekly", today)).toBe("2026-12-17");
  });
});

describe("dueDates", () => {
  it("lists every missed date and where to go next", () => {
    expect(dueDates("2026-10-31", "monthly", 31, "2026-12-10")).toEqual({ days: ["2026-10-31", "2026-11-30"], next: "2026-12-31" });
  });
  it("is empty when nothing is due yet", () => {
    expect(dueDates("2026-12-15", "monthly", 15, "2026-12-10")).toEqual({ days: [], next: "2026-12-15" });
  });
  it("includes today", () => {
    expect(dueDates("2026-12-10", "weekly", 10, "2026-12-10").days).toEqual(["2026-12-10"]);
  });
  it("stops at the cap and resumes from there next time", () => {
    const r = dueDates("2020-01-01", "weekly", 1, "2026-12-10", 3);
    expect(r).toEqual({ days: ["2020-01-01", "2020-01-08", "2020-01-15"], next: "2020-01-22" });
  });
});

describe("labels", () => {
  it("reads naturally", () => {
    expect(repeatLabel("monthly", "2026-12-05")).toBe("Every month on the 5th");
    expect(repeatLabel("weekly", "2026-12-11")).toBe("Every week on Friday");
    expect(repeatLabel("yearly", "2027-03-12")).toBe("Every year on 12 March");
    expect(repeatLabel("monthly", "2027-02-28", 31)).toBe("Every month on the 31st");
  });
  it("gets ordinals right", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "31st"]);
  });
});
