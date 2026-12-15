import { describe, expect, it } from "vitest";
import { dayStart } from "@/lib/dates";
import { studyDay, type StudyDaySession } from "@/lib/study-day";

const day = "2026-12-10";
const start = dayStart(day);
const end = dayStart("2026-12-11");
const at = (hhmm: string, d = day) => new Date(`${d}T${hhmm}:00+06:00`).toISOString();
const bangla = { id: "t1", title: "Bangla grammar", category: { name: "BCS", color: "#2a78d6" }, subcategory: { name: "Bangla" } };
const math = { id: "t2", title: "Math", category: { name: "Bank", color: null }, subcategory: null };

describe("studyDay", () => {
  it("groups by task, most time first, with sittings and first/last times", () => {
    const sessions: StudyDaySession[] = [
      { started_at: at("08:00"), ended_at: at("09:00"), task: bangla },
      { started_at: at("10:00"), ended_at: at("12:00"), task: math },
      { started_at: at("20:00"), ended_at: at("20:30"), task: bangla },
    ];
    const r = studyDay(day, start, end, sessions);
    expect(r.totalSeconds).toBe(3.5 * 3600);
    expect(r.sittings).toBe(3);
    expect(r.tasks.map((t) => [t.title, t.seconds, t.sittings])).toEqual([
      ["Math", 7200, 1],
      ["Bangla grammar", 5400, 2],
    ]);
    expect(r.first).toBe(at("08:00"));
    expect(r.last).toBe(at("20:30"));
  });

  it("counts only the part of a session on that day", () => {
    const r = studyDay(day, start, end, [{ started_at: at("23:00"), ended_at: at("01:00", "2026-12-11"), task: math }]);
    expect(r.totalSeconds).toBe(3600);
    expect(r.last).toBe(end.toISOString());
  });

  it("is empty for a day with nothing, and names a deleted task", () => {
    expect(studyDay(day, start, end, []).tasks).toEqual([]);
    const r = studyDay(day, start, end, [{ started_at: at("09:00"), ended_at: at("09:30"), task: null }]);
    expect(r.tasks[0]).toMatchObject({ title: "Deleted task", category: "No category", seconds: 1800 });
  });
});
