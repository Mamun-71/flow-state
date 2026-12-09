import type { JobStatus } from "@/lib/database.types";

export const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  preli: "Preli",
  written: "Written",
  viva: "Viva",
  practical: "Practical",
  not_appeared: "Not Appeared",
};

/** The exam stages, in order. "Not Appeared" sits outside the track. */
export const JOB_STAGES: JobStatus[] = ["preli", "written", "viva", "practical"];

/** "Today", "Tomorrow", "in 5 days". */
export function countdownLabel(daysLeft: number): string {
  if (daysLeft === 0) return "Today";
  if (daysLeft === 1) return "Tomorrow";
  return `in ${daysLeft} days`;
}

/** How close an exam is: drives the color of countdowns. */
export type Urgency = "now" | "soon" | "later";
export function urgencyOf(daysLeft: number): Urgency {
  if (daysLeft <= 3) return "now";
  if (daysLeft <= 14) return "soon";
  return "later";
}

export const URGENCY_CLASS: Record<Urgency, { chip: string; text: string; bar: string }> = {
  now: { chip: "bg-destructive/12 text-destructive", text: "text-destructive", bar: "bg-destructive" },
  soon: { chip: "bg-status-over/15 text-[color-mix(in_oklch,var(--status-over),var(--foreground)_35%)]", text: "text-status-over", bar: "bg-status-over" },
  later: { chip: "bg-primary/10 text-primary", text: "text-primary", bar: "bg-primary" },
};

/** Whole days from `today` to `date` ("yyyy-MM-dd" strings). */
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

/** The job's code as shown and searched: 12 → "Job#12". */
export function jobCode(serial: number): string {
  return `Job#${serial}`;
}

/** Jobs shown per page. */
export const JOBS_PAGE_SIZE = 12;
