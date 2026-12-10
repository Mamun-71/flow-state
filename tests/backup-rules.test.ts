import { describe, expect, it } from "vitest";
import { chunkRows, cleanRow, parseBackup, sortForRestore } from "@/lib/backup-rules";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("parseBackup", () => {
  it("reads the tables it knows, in restore order", () => {
    const r = parseBackup({ app: "DaybookLife", version: 2, exported_at: "2026-12-10T00:00:00Z", notes: [{ id: id(1) }], categories: [{ id: id(2) }], other: [1] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.backup.tables.map((t) => t.table)).toEqual(["categories", "notes"]);
    expect(r.backup.exportedAt).toBe("2026-12-10T00:00:00Z");
  });

  it("accepts the first backup format, which had no app name", () => {
    const r = parseBackup({ exported_at: "x", categories: [], tasks: [{ id: id(1) }], time_sessions: [] });
    expect(r.ok && r.backup.tables.find((t) => t.table === "tasks")?.rows).toHaveLength(1);
  });

  it("drops rows without a proper id and counts them", () => {
    const r = parseBackup({ todos: [{ id: id(1) }, { id: "nope" }, null, "x", { title: "no id" }] });
    expect(r.ok && r.backup.tables[0].rows).toHaveLength(1);
    expect(r.ok && r.backup.invalidRows).toBe(4);
  });

  it("refuses files that aren't a DaybookLife backup", () => {
    expect(parseBackup(null)).toMatchObject({ ok: false });
    expect(parseBackup([1, 2])).toMatchObject({ ok: false });
    expect(parseBackup({ hello: "world" })).toMatchObject({ ok: false });
    expect(parseBackup({ app: "Other", todos: [] })).toMatchObject({ ok: false, error: "This backup is from a different app." });
  });
});

describe("sortForRestore", () => {
  it("puts older rows first", () => {
    const rows = [
      { id: id(2), created_at: "2026-02-01" },
      { id: id(1), created_at: "2026-01-01" },
    ];
    expect(sortForRestore("todos", rows).map((r) => r.id)).toEqual([id(1), id(2)]);
  });
  it("keeps jobs in Job# order", () => {
    const rows = [
      { id: id(1), serial: 10, created_at: "2026-01-01" },
      { id: id(2), serial: 9, created_at: "2026-02-01" },
    ];
    expect(sortForRestore("job_applications", rows).map((r) => r.serial)).toEqual([9, 10]);
  });
});

describe("chunkRows", () => {
  it("splits by count and by size", () => {
    expect(chunkRows([1, 2, 3, 4, 5], 1_000_000, 2)).toEqual([[1, 2], [3, 4], [5]]);
    const big = "x".repeat(300);
    expect(chunkRows([big, big, big], 700).map((c) => c.length)).toEqual([2, 1]);
  });
  it("never makes an empty chunk, even for one oversized row", () => {
    expect(chunkRows(["x".repeat(1000)], 10)).toEqual([["x".repeat(1000)]]);
    expect(chunkRows([])).toEqual([]);
  });
});

describe("cleanRow", () => {
  it("drops the owner so the signed-in user owns the copy", () => {
    expect(cleanRow("notes", { id: id(1), user_id: id(9), body: "hi" })).toEqual({ id: id(1), body: "hi" });
  });
  it("drops job numbers, which are given anew", () => {
    expect(cleanRow("job_applications", { id: id(1), serial: 4, title: "A" })).toEqual({ id: id(1), title: "A" });
  });
  it("ignores keys that aren't plain column names", () => {
    expect(cleanRow("todos", { id: id(1), "title,priority": 1, "x->y": 2, Title: 3, title: "ok" })).toEqual({ id: id(1), title: "ok" });
  });
});

describe("cleanRow upgrades backups from before 010", () => {
  it("turns old habit kinds into the new ones", () => {
    expect(cleanRow("habits", { kind: "prayer", target: 5 })).toMatchObject({ kind: "units", units: ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"], target: 5 });
    expect(cleanRow("habits", { kind: "do", target: 3 })).toMatchObject({ kind: "units", units: ["1", "2", "3"] });
    expect(cleanRow("habits", { kind: "do", target: 30 })).toMatchObject({ kind: "check", target: 1, units: null });
    expect(cleanRow("habits", { kind: "avoid", target: 1 })).toMatchObject({ kind: "avoid" });
  });

  it("turns prayer marks into units done", () => {
    expect(cleanRow("habit_logs", { status: "partial", value: 2, detail: { fajr: "on_time", asr: "late", isha: "missed" } })).toMatchObject({
      status: "partial",
      value: 2,
      detail: { done: [0, 2] },
    });
    expect(cleanRow("habit_logs", { status: "kept", value: 1, detail: {} })).toMatchObject({ detail: { done: [0] } });
    expect(cleanRow("habit_logs", { status: "rest", value: 0, detail: {} })).toMatchObject({ detail: {} });
  });
});
