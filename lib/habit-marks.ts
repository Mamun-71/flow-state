import type { DayMark } from "@/lib/habit-rules";

/** How each day's habit mark is drawn, and read aloud. Shared by Habits and the weekly review. */
export const MARK_CLASS: Record<DayMark, string> = {
  kept: "bg-status-done",
  partial: "bg-status-done/40",
  rest: "bg-muted-foreground/25",
  missed: "bg-destructive/45",
  none: "bg-muted-foreground/15",
  open: "bg-muted ring-1 ring-inset ring-border",
  off: "bg-transparent",
};

export const MARK_LABEL: Record<DayMark, string> = {
  kept: "kept",
  partial: "partly done",
  rest: "rest day",
  missed: "missed",
  none: "not marked",
  open: "not marked yet",
  off: "not scheduled",
};
