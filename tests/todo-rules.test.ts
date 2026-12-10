import { describe, expect, it } from "vitest";
import { dueLabel, parseQuickAdd } from "@/lib/todo-rules";

const today = "2026-12-10"; // a Thursday

describe("parseQuickAdd", () => {
  it("takes a due date and priority off the end", () => {
    expect(parseQuickAdd("Pay bills tomorrow !high", today)).toEqual({ title: "Pay bills", due: "2026-12-11", priority: 3, repeat: null });
  });

  it("reads priority words and numbers", () => {
    expect(parseQuickAdd("Call bank !med", today).priority).toBe(2);
    expect(parseQuickAdd("Call bank !1", today).priority).toBe(1);
  });

  it("reads today, tmr and next week", () => {
    expect(parseQuickAdd("Gym today", today).due).toBe(today);
    expect(parseQuickAdd("Gym tmr", today).due).toBe("2026-12-11");
    expect(parseQuickAdd("Report next week", today)).toEqual({ title: "Report", due: "2026-12-17", priority: 0, repeat: null });
  });

  it("finds the next matching weekday", () => {
    expect(parseQuickAdd("Call mom fri", today).due).toBe("2026-12-11");
    expect(parseQuickAdd("Call mom monday", today).due).toBe("2026-12-14");
  });

  it("means next week's day when the weekday is today", () => {
    expect(parseQuickAdd("Gym thu", today).due).toBe("2026-12-17");
  });

  it("leaves words in the middle of the title alone", () => {
    expect(parseQuickAdd("Fix the monday bug", today)).toEqual({ title: "Fix the monday bug", due: null, priority: 0, repeat: null });
  });

  it("never turns the whole text into a date", () => {
    expect(parseQuickAdd("today", today)).toEqual({ title: "today", due: null, priority: 0, repeat: null });
  });
});

describe("parseQuickAdd repeats", () => {
  it("reads a repeat word and starts it today", () => {
    expect(parseQuickAdd("Water the plants daily", today)).toEqual({ title: "Water the plants", due: today, priority: 0, repeat: "daily" });
    expect(parseQuickAdd("Pay rent every month !high", today)).toEqual({ title: "Pay rent", due: today, priority: 3, repeat: "monthly" });
  });

  it("keeps a given date as the first due date", () => {
    expect(parseQuickAdd("Gym tomorrow weekly", today)).toMatchObject({ title: "Gym", due: "2026-12-11", repeat: "weekly" });
    expect(parseQuickAdd("Gym weekly tomorrow", today)).toMatchObject({ title: "Gym", due: "2026-12-11", repeat: "weekly" });
  });

  it("turns 'every fri' into weekly from the next Friday", () => {
    expect(parseQuickAdd("Jumu'ah prep every fri", today)).toEqual({ title: "Jumu'ah prep", due: "2026-12-11", priority: 0, repeat: "weekly" });
  });

  it("leaves repeat words in the middle alone", () => {
    expect(parseQuickAdd("Read the weekly report", today)).toMatchObject({ title: "Read the weekly report", repeat: null });
    expect(parseQuickAdd("every day", today)).toMatchObject({ title: "every day", repeat: null });
  });
});

describe("dueLabel", () => {
  it("marks past dates as overdue", () => {
    expect(dueLabel("2026-12-09", today)).toEqual({ text: "Yesterday", tone: "overdue" });
    expect(dueLabel("2026-12-07", today)).toEqual({ text: "Overdue 3d", tone: "overdue" });
  });

  it("names today, tomorrow and the coming week", () => {
    expect(dueLabel(today, today)).toEqual({ text: "Today", tone: "today" });
    expect(dueLabel("2026-12-11", today)).toEqual({ text: "Tomorrow", tone: "soon" });
    expect(dueLabel("2026-12-14", today)).toEqual({ text: "Monday", tone: "soon" });
  });

  it("shows a date further out, with the year only when it differs", () => {
    expect(dueLabel("2026-12-25", today)).toEqual({ text: "25 Dec", tone: "later" });
    expect(dueLabel("2027-01-20", today)).toEqual({ text: "20 Jan 2027", tone: "later" });
  });
});
