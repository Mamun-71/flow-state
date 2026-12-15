import { describe, expect, it } from "vitest";
import { backupDue } from "@/lib/backup-rules";
import { summarizeMoney } from "@/lib/money-rules";
import { buildYearReview, type YearInput } from "@/lib/year-rules";

describe("backupDue", () => {
  it("is due when there is no backup, or the last is 30+ days old", () => {
    expect(backupDue(undefined, undefined, "2026-12-15")).toEqual({ due: true, daysSince: null });
    expect(backupDue("2026-11-15", undefined, "2026-12-15")).toEqual({ due: true, daysSince: 30 });
    expect(backupDue("2026-12-01", undefined, "2026-12-15")).toEqual({ due: false, daysSince: 14 });
  });

  it("stays quiet while snoozed, and ignores junk cookies", () => {
    expect(backupDue(undefined, "2026-12-20", "2026-12-15").due).toBe(false);
    expect(backupDue(undefined, "2026-12-15", "2026-12-15").due).toBe(true);
    expect(backupDue("junk", "junk", "2026-12-15")).toEqual({ due: true, daysSince: null });
  });
});

describe("summarizeMoney", () => {
  it("counts transfer fees as spending and ranks categories", () => {
    const s = summarizeMoney(
      [
        { kind: "income", amount_poisha: 500000, fee_poisha: 0, category_id: "sal" },
        { kind: "expense", amount_poisha: 100000, fee_poisha: 0, category_id: "food" },
        { kind: "expense", amount_poisha: 30000, fee_poisha: 0, category_id: null },
        { kind: "expense", amount_poisha: 50000, fee_poisha: 0, category_id: "food" },
        { kind: "transfer", amount_poisha: 200000, fee_poisha: 1850, category_id: null },
      ],
      [{ id: "food", name: "Food", color: "#f00" }],
    );
    expect(s.income).toBe(500000);
    expect(s.spending).toBe(181850);
    expect(s.net).toBe(318150);
    expect(s.topSpending.map((c) => [c.name, c.poisha])).toEqual([
      ["Food", 150000],
      ["Uncategorized", 30000],
    ]);
  });
});

describe("buildYearReview", () => {
  const at = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+06:00`).toISOString();
  const input: YearInput = {
    sessions: [
      { started_at: at("2026-11-01", "08:00"), ended_at: at("2026-11-01", "10:00"), category_id: "bcs" },
      { started_at: at("2026-11-02", "08:00"), ended_at: at("2026-11-02", "09:00"), category_id: "bcs" },
      { started_at: at("2026-12-10", "08:00"), ended_at: at("2026-12-10", "08:30"), category_id: "bank" },
      { started_at: at("2025-12-31", "23:00"), ended_at: at("2026-01-01", "01:00"), category_id: "bcs" },
    ],
    categories: [
      { id: "bcs", name: "BCS", color: null },
      { id: "bank", name: "Bank", color: null },
    ],
    habits: [{ id: "h", name: "Namaz", kind: "units", units: ["F", "D", "A", "M", "I"], days: 127, created_at: "2026-12-12T00:00:00Z" }],
    habitLogs: [
      { habit_id: "h", day: "2026-12-12", status: "kept", value: 5 },
      { habit_id: "h", day: "2026-12-13", status: "partial", value: 3 },
      { habit_id: "h", day: "2026-12-14", status: "rest", value: 0 },
    ],
    jobs: [
      { apply_date: "2026-03-01", result: "pass" },
      { apply_date: "2026-05-01", result: "fail" },
      { apply_date: "2026-06-01", result: null },
      { apply_date: "2025-12-01", result: "fail" },
    ],
    notes: [
      { day: "2026-12-01", emotion: "victory" },
      { day: "2026-12-01", emotion: "victory" },
      { day: "2026-12-02", emotion: "sad" },
    ],
    todos: [{ completed_at: "2026-06-01T05:00:00Z" }, { completed_at: null }],
    money: null,
  };

  it("sums the year, clipping sessions at its edges", () => {
    const r = buildYearReview(2026, "2026-12-15", input);
    expect(r.through).toBe("2026-12-15");
    expect(r.study.totalSeconds).toBe(4.5 * 3600); // 1h on Jan 1 + 2h + 1h + 30m
    expect(r.study.bestMonth).toBe(10); // November
    expect(r.study.bestDay).toEqual({ day: "2026-11-01", seconds: 7200 });
    expect(r.study.studyDays).toBe(4);
    expect(r.study.longestRun).toBe(2);
    expect(r.study.topCategories[0]).toMatchObject({ name: "BCS", seconds: 4 * 3600 });
  });

  it("covers habits, jobs, notes and to-dos", () => {
    const r = buildYearReview(2026, "2026-12-15", input);
    // Scheduled 12th to 15th, minus the rest day: 3 days, 15 prayers possible.
    expect(r.habits).toEqual([{ name: "Namaz", kind: "units", kept: 1, scheduled: 3, unitsDone: 8, unitsPossible: 15 }]);
    expect(r.jobs).toEqual({ applied: 3, passed: 1, failed: 1, pending: 1 });
    expect(r.notes).toEqual({ notes: 3, daysWritten: 2, top: [{ emoji: "🏆", label: "Victory", count: 2 }, { emoji: "😔", label: "Sad", count: 1 }] });
    expect(r.todosDone).toBe(1);
    expect(r.money).toBeNull();
  });
});
