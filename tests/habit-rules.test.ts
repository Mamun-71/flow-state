import { describe, expect, it } from "vitest";
import { doneUnits, habitStats, statusFor, unitTally } from "@/lib/habit-rules";
import { emotionOf, mostFelt } from "@/lib/emotions";
import { readableOn } from "@/lib/colors";

describe("statusFor", () => {
  it("Do by unit: all units done is kept, some is partial, none clears the day", () => {
    expect(statusFor("units", 5, { done: [0, 1, 2, 3, 4] })).toEqual({ status: "kept", value: 5, detail: { done: [0, 1, 2, 3, 4] } });
    expect(statusFor("units", 5, { done: [3, 0] })).toEqual({ status: "partial", value: 2, detail: { done: [0, 3] } });
    expect(statusFor("units", 5, { done: [] })).toBeNull();
  });

  it("Do by unit: ignores repeats and units that no longer exist", () => {
    expect(statusFor("units", 3, { done: [1, 1, 7, -1] })).toEqual({ status: "partial", value: 1, detail: { done: [1] } });
    expect(doneUnits({ done: [4, 0, 2] }, 3)).toEqual([0, 2]);
    expect(doneUnits(null, 3)).toEqual([]);
  });

  it("Do by check: checked is kept, unchecked clears the day", () => {
    expect(statusFor("check", 0, { checked: true })).toEqual({ status: "kept", value: 1, detail: {} });
    expect(statusFor("check", 0, { checked: false })).toBeNull();
  });

  it("Avoid: clean is kept, a slip is missed, nothing clears the day", () => {
    expect(statusFor("avoid", 0, { clean: true })?.status).toBe("kept");
    expect(statusFor("avoid", 0, { clean: false })?.status).toBe("missed");
    expect(statusFor("avoid", 0, {})).toBeNull();
  });
});

describe("habitStats week units", () => {
  it("adds up units done this week against units possible", () => {
    const logs = new Map([
      ["2026-12-04", { status: "kept" as const, value: 5 }],
      ["2026-12-05", { status: "partial" as const, value: 3 }],
      ["2026-12-06", { status: "rest" as const, value: 0 }],
    ]);
    const s = habitStats({ kind: "units", days: 127, created_at: "2026-11-01T00:00:00Z", units: ["F", "D", "A", "M", "I"] }, logs, "2026-12-10", "2026-11-01", "2026-12-04");
    expect(s.week.units).toBe(8);
    expect(s.week.unitsPossible).toBe(35);
  });
});

describe("emotions", () => {
  it("reads the picked emotion, or maps an old mood", () => {
    expect(emotionOf({ emotion: "love", mood: 1 })?.label).toBe("Love");
    expect(emotionOf({ mood: 5 })?.value).toBe("joy");
    expect(emotionOf({ mood: 1 })?.value).toBe("sorrow");
    expect(emotionOf({ mood: null })).toBeUndefined();
  });

  it("finds the emotion felt most, ties to the latest", () => {
    expect(mostFelt(["joy", "sad", "joy", null])?.value).toBe("joy");
    expect(mostFelt(["joy", "sad"])?.value).toBe("sad");
    expect(mostFelt([null, undefined])).toBeUndefined();
  });
});

describe("readableOn", () => {
  it("uses white on dark colours and ink on light ones", () => {
    expect(readableOn("#4a3aa7")).toBe("#ffffff");
    expect(readableOn("#eda100")).toBe("#1d2b4c");
    expect(readableOn("#ffffff")).toBe("#1d2b4c");
    expect(readableOn(null)).toBe("#ffffff");
  });
});

describe("unitTally", () => {
  const units = ["Fajr", "Dhuhr", "Asr"];
  it("counts each unit over scheduled days, skipping rest and open days, most missed first", () => {
    const logs = {
      "2026-12-10": { status: "partial" as const, detail: { done: [1, 2] } },
      "2026-12-11": { status: "kept" as const, detail: { done: [0, 1, 2] } },
      "2026-12-12": { status: "rest" as const, detail: {} },
      // 13th: nothing marked and past the edit window, so all missed
      // 14th to 16th: still open (inside the edit window)
    };
    const t = unitTally(units, 127, logs, "2026-12-16", "2026-12-10");
    expect(t).toEqual([
      { name: "Fajr", done: 1, possible: 3 },
      { name: "Dhuhr", done: 2, possible: 3 },
      { name: "Asr", done: 2, possible: 3 },
    ]);
  });
});
