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

type Sortable = { exam_date: string | null; apply_date: string; result: string | null; created_at: string };

/** 0: has an exam date, 1: no exam date, 2: failed (always last). */
function jobGroup(j: Sortable): number {
  if (j.result === "fail") return 2;
  return j.exam_date ? 0 : 1;
}

/**
 * The Jobs list order:
 * 1. jobs with an exam date: upcoming exams soonest first, then past exams, latest first;
 * 2. then the rest, earliest application first;
 * 3. failed jobs at the end, earliest application first.
 */
export function compareJobs(a: Sortable, b: Sortable, today: string): number {
  const ga = jobGroup(a);
  const gb = jobGroup(b);
  if (ga !== gb) return ga - gb;
  if (ga === 0) {
    const pa = a.exam_date! < today;
    const pb = b.exam_date! < today;
    if (pa !== pb) return pa ? 1 : -1;
    const byExam = pa ? b.exam_date!.localeCompare(a.exam_date!) : a.exam_date!.localeCompare(b.exam_date!);
    if (byExam) return byExam;
  }
  return a.apply_date.localeCompare(b.apply_date) || a.created_at.localeCompare(b.created_at);
}

/**
 * The Jobs list views. All but "all" leave failed jobs out.
 * "" (the default): by applied date, latest first
 * asc: by applied date, earliest first
 * exam: only jobs with an exam date, upcoming soonest first, then past exams
 * nofail: exam dates first, then earliest applied
 * all: everything, failed jobs last
 */
export const JOB_VIEWS = ["asc", "exam", "nofail", "all"] as const;
export type JobView = (typeof JOB_VIEWS)[number] | "";

export function sortJobs<T extends Sortable>(jobs: T[], view: JobView, today: string): T[] {
  const byApply = (a: T, b: T) => a.apply_date.localeCompare(b.apply_date) || a.created_at.localeCompare(b.created_at);
  if (view === "asc") return [...jobs].sort(byApply);
  if (view === "") return [...jobs].sort((a, b) => byApply(b, a));
  return [...jobs].sort((a, b) => compareJobs(a, b, today));
}

export type JobStatRow = {
  status: JobStatus;
  result: "pass" | "fail" | null;
  grade: number | null;
  organization: string;
  apply_date: string;
  exam_date: string | null;
};

export type JobStats = {
  total: number;
  pending: number;
  passed: number;
  failed: number;
  notAppeared: number;
  /** Passed ÷ decided (passed + failed), or null with nothing decided yet. */
  successRate: number | null;
  /** Failed jobs by the stage they failed at. */
  failedAt: { status: JobStatus; count: number }[];
  /** Jobs that got at least this far (a later stage or a pass counts too). */
  reached: { status: JobStatus; count: number }[];
  upcomingExams: number;
  examsThisMonth: number;
  /** The last 12 months, oldest first. */
  perMonth: { month: string; count: number }[];
  byGrade: { grade: string; total: number; passed: number; failed: number }[];
  /** Up to 8 organizations with the most applications. */
  topOrganizations: { name: string; total: number; passed: number; failed: number }[];
};

/** Everything on the Jobs Stats tab, from every application. */
export function jobStats(rows: JobStatRow[], today: string): JobStats {
  const stageIndex = (s: JobStatus) => JOB_STAGES.indexOf(s);
  const passed = rows.filter((r) => r.result === "pass").length;
  const failed = rows.filter((r) => r.result === "fail").length;
  const notAppeared = rows.filter((r) => r.status === "not_appeared" && r.result === null).length;

  const month = today.slice(0, 7);
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(`${month}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - (11 - i));
    return d.toISOString().slice(0, 7);
  });

  const grades = new Map<string, { total: number; passed: number; failed: number }>();
  const orgs = new Map<string, { name: string; total: number; passed: number; failed: number }>();
  for (const r of rows) {
    const g = r.grade === null ? "No grade" : `Grade ${r.grade}`;
    const gRow = grades.get(g) ?? { total: 0, passed: 0, failed: 0 };
    const key = r.organization.trim().toLowerCase();
    const oRow = orgs.get(key) ?? { name: r.organization.trim(), total: 0, passed: 0, failed: 0 };
    for (const row of [gRow, oRow]) {
      row.total += 1;
      if (r.result === "pass") row.passed += 1;
      if (r.result === "fail") row.failed += 1;
    }
    grades.set(g, gRow);
    orgs.set(key, oRow);
  }

  return {
    total: rows.length,
    pending: rows.length - passed - failed - notAppeared,
    passed,
    failed,
    notAppeared,
    successRate: passed + failed ? passed / (passed + failed) : null,
    failedAt: JOB_STAGES.map((status) => ({ status, count: rows.filter((r) => r.result === "fail" && r.status === status).length })),
    reached: JOB_STAGES.map((status) => ({
      status,
      count: rows.filter((r) => r.status !== "not_appeared" && (stageIndex(r.status) >= stageIndex(status) || r.result === "pass")).length,
    })),
    upcomingExams: rows.filter((r) => r.exam_date && r.exam_date >= today && r.result === null).length,
    examsThisMonth: rows.filter((r) => r.exam_date?.startsWith(month)).length,
    perMonth: months.map((m) => ({ month: m, count: rows.filter((r) => r.apply_date.startsWith(m)).length })),
    byGrade: [...grades.entries()]
      .map(([grade, v]) => ({ grade, ...v }))
      .sort((a, b) => (a.grade === "No grade" ? 1 : b.grade === "No grade" ? -1 : Number(a.grade.slice(6)) - Number(b.grade.slice(6)))),
    topOrganizations: [...orgs.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)).slice(0, 8),
  };
}
