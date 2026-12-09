import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { JobApplication, JobResult, JobStatus } from "@/lib/database.types";
import { JOBS_PAGE_SIZE, daysUntil } from "@/lib/job-meta";
import { JOB_GRADES, JOB_STATUSES } from "@/lib/validation";

/** Which SQL file still needs running: none, 004 (the table) or 006 (codes, exam dates). */
export type JobsSetup = "ok" | "table" | "columns";



const isMissingTable = (code?: string) => code === "42P01" || code === "PGRST205";
const isMissingColumn = (code?: string) => code === "42703" || code === "PGRST204";

export type JobStatusFilter = JobStatus | JobResult | "";
export type JobFilters = {
  /** Text, or a code like "job#12", "#12" or "12". */
  q: string;
  status: JobStatusFilter;
  /** A grade 9–20, "none" for jobs without a grade, or "" for all. */
  grade: string;
  page: number;
};

const STATUS_FILTERS: readonly string[] = [...JOB_STATUSES, "pass", "fail"];

export function parseJobFilters(sp: Record<string, string | string[] | undefined>): JobFilters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const status = one(sp.status);
  const grade = one(sp.grade);
  const page = Number(one(sp.page));
  return {
    q: one(sp.q).trim().slice(0, 100),
    status: (STATUS_FILTERS.includes(status) ? status : "") as JobStatusFilter,
    grade: grade === "none" || JOB_GRADES.includes(Number(grade)) ? grade : "",
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

/** "job#12", "JOB #12", "#12" → 12. A bare number may be a code or text. */
function parseCode(q: string): { serial: number; exact: boolean } | null {
  const m = /^(job\s*)?(#\s*)?(\d{1,7})$/i.exec(q.replace(/\s+/g, " ").trim());
  if (!m) return null;
  return { serial: Number(m[3]), exact: Boolean(m[1] || m[2]) };
}

export type JobsSummary = {
  total: number;
  active: number;
  passed: number;
  failed: number;
  byStatus: Record<JobStatus, number>;
  byGrade: Record<string, number>; // "9".."20" and "none"
};

export type UpcomingExam = Pick<JobApplication, "id" | "title" | "organization" | "post_name" | "status" | "exam_date"> & {
  serial: number | null;
  daysLeft: number;
};

export type JobsPage = {
  jobs: JobApplication[];
  /** Jobs matching the filters. */
  total: number;
  page: number;
  pageCount: number;
  setup: JobsSetup;
  summary: JobsSummary;
  upcoming: UpcomingExam[];
};

const emptySummary = (): JobsSummary => ({
  total: 0,
  active: 0,
  passed: 0,
  failed: 0,
  byStatus: { preli: 0, written: 0, viva: 0, practical: 0, not_appeared: 0 },
  byGrade: {},
});

/** One page of the user's jobs matching the filters, plus totals over all of them. */
export async function getJobsPage(filters: JobFilters, today: string): Promise<JobsPage> {
  const supabase = await createClient();

  // Is everything set up? (Table from 004; serial and exam date from 005/006.)
  const probe = await supabase.from("job_applications").select("serial, exam_date").limit(1);
  if (probe.error && isMissingTable(probe.error.code)) {
    return { jobs: [], total: 0, page: 1, pageCount: 1, setup: "table", summary: emptySummary(), upcoming: [] };
  }
  if (probe.error && !isMissingColumn(probe.error.code)) throw probe.error;
  const setup: JobsSetup = probe.error ? "columns" : "ok";
  const ready = setup === "ok";

  // ── The page ──────────────────────────────────────────────
  let query = supabase.from("job_applications").select("*", { count: "exact" });
  if (filters.status === "pass" || filters.status === "fail") query = query.eq("result", filters.status);
  else if (filters.status) query = query.eq("status", filters.status);
  if (filters.grade === "none") query = query.is("grade", null);
  else if (filters.grade) query = query.eq("grade", Number(filters.grade));

  if (filters.q) {
    const code = ready ? parseCode(filters.q) : null;
    // PostgREST filter syntax: keep only characters that can't break it.
    const text = filters.q.replace(/[,()*%\\"':]/g, " ").replace(/\s+/g, " ").trim();
    const textMatch = text
      ? [`title.ilike.*${text}*`, `organization.ilike.*${text}*`, `post_name.ilike.*${text}*`, ...(ready ? [`notes.ilike.*${text}*`] : [])]
      : [];
    if (code?.exact) query = query.eq("serial", code.serial);
    else if (code) query = query.or([`serial.eq.${code.serial}`, ...textMatch].join(","));
    else if (textMatch.length) query = query.or(textMatch.join(","));
  }

  const from = (filters.page - 1) * JOBS_PAGE_SIZE;
  const [pageRes, allRes, upcoming] = await Promise.all([
    query
      .order("apply_date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(from, from + JOBS_PAGE_SIZE - 1),
    // Small columns of every job, for the tiles, pipeline and filter counts.
    supabase.from("job_applications").select("status, result, grade"),
    ready ? getUpcomingExams(today, 4) : Promise.resolve([]),
  ]);
  if (allRes.error) throw allRes.error;

  const summary = emptySummary();
  for (const j of allRes.data) {
    summary.total += 1;
    summary.byStatus[j.status] += 1;
    if (j.result === "pass") summary.passed += 1;
    else if (j.result === "fail") summary.failed += 1;
    else if (j.status !== "not_appeared") summary.active += 1;
    const g = j.grade === null ? "none" : String(j.grade);
    summary.byGrade[g] = (summary.byGrade[g] ?? 0) + 1;
  }

  let jobs: JobApplication[] = [];
  let total = 0;
  if (pageRes.error?.code === "PGRST103") {
    // Past the last page: the caller redirects using the real count.
    const { count } = await query.range(0, 0);
    total = count ?? 0;
  } else if (pageRes.error) {
    throw pageRes.error;
  } else {
    total = pageRes.count ?? 0;
    jobs = pageRes.data.map((j) => ({
      ...j,
      exam_date: j.exam_date ?? null,
      circular_url: j.circular_url ?? null,
      notes: j.notes ?? null,
      serial: j.serial ?? 0,
    }));
  }

  return {
    jobs,
    total,
    page: filters.page,
    pageCount: Math.max(1, Math.ceil(total / JOBS_PAGE_SIZE)),
    setup,
    summary,
    upcoming,
  };
}

/** Exams from today on, for applications still waiting on a result. Empty if Jobs isn't set up. */
export async function getUpcomingExams(today: string, limit = 3): Promise<UpcomingExam[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("job_applications")
    .select("id, serial, title, organization, post_name, status, exam_date")
    .gte("exam_date", today)
    .is("result", null)
    .order("exam_date")
    .limit(limit);
  if (error) {
    if (isMissingTable(error.code) || isMissingColumn(error.code)) return [];
    throw error;
  }
  return data.map((j) => ({ ...j, serial: j.serial ?? null, daysLeft: daysUntil(j.exam_date!, today) }));
}
