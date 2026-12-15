import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { JobApplication, JobStatus } from "@/lib/database.types";
import { readAll } from "@/lib/data";
import { JOBS_PAGE_SIZE, JOB_VIEWS, daysUntil, jobStats, sortJobs, type JobStatRow, type JobStats, type JobView } from "@/lib/job-meta";
import { JOB_GRADES } from "@/lib/validation";

/** Which SQL file still needs running: none, 004 (the table) or 006 (codes, exam dates). */
export type JobsSetup = "ok" | "table" | "columns";



const isMissingTable = (code?: string) => code === "42P01" || code === "PGRST205";
const isMissingColumn = (code?: string) => code === "42703" || code === "PGRST204";

export type { JobView };
export type JobFilters = {
  /** Text, or a code like "job#12", "#12" or "12". */
  q: string;
  view: JobView;
  /** A grade 9–20, "none" for jobs without a grade, or "" for all. */
  grade: string;
  page: number;
};

const VIEWS: readonly string[] = JOB_VIEWS;

export function parseJobFilters(sp: Record<string, string | string[] | undefined>): JobFilters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const view = one(sp.view);
  const grade = one(sp.grade);
  const page = Number(one(sp.page));
  return {
    q: one(sp.q).trim().slice(0, 100),
    view: (VIEWS.includes(view) ? view : "") as JobView,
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
  /** Not failed and with an exam date (the "Exam date" view). */
  withExam: number;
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
  /** The Post No. column exists (011_job_post_no_emotions.sql). */
  postNoReady: boolean;
  summary: JobsSummary;
  upcoming: UpcomingExam[];
};

const emptySummary = (): JobsSummary => ({
  total: 0,
  active: 0,
  passed: 0,
  failed: 0,
  withExam: 0,
  byStatus: { preli: 0, written: 0, viva: 0, practical: 0, not_appeared: 0 },
  byGrade: {},
});

/** One page of the user's jobs matching the filters, plus totals over all of them. */
export async function getJobsPage(filters: JobFilters, today: string): Promise<JobsPage> {
  const supabase = await createClient();

  // Is everything set up? (Table from 004; serial and exam date from 005/006.)
  const probe = await supabase.from("job_applications").select("serial, exam_date").limit(1);
  if (probe.error && isMissingTable(probe.error.code)) {
    return { jobs: [], total: 0, page: 1, pageCount: 1, setup: "table", postNoReady: false, summary: emptySummary(), upcoming: [] };
  }
  if (probe.error && !isMissingColumn(probe.error.code)) throw probe.error;
  const setup: JobsSetup = probe.error ? "columns" : "ok";
  const ready = setup === "ok";
  const postNoReady = ready && !(await supabase.from("job_applications").select("post_no").limit(1)).error;

  // ── The page ──────────────────────────────────────────────
  const code = filters.q && ready ? parseCode(filters.q) : null;
  // PostgREST filter syntax: keep only characters that can't break it.
  const text = filters.q.replace(/[,()*%\\"':]/g, " ").replace(/\s+/g, " ").trim();
  const textMatch = text
    ? [`title.ilike.*${text}*`, `organization.ilike.*${text}*`, `post_name.ilike.*${text}*`, ...(ready ? [`notes.ilike.*${text}*`] : []), ...(postNoReady ? [`post_no.ilike.*${text}*`] : [])]
    : [];
  /** The filtered query, built fresh for each batch of rows readAll fetches. */
  const matching = () => {
    let query = supabase.from("job_applications").select("*");
    // Every view but "All" leaves failed jobs out (a null result is still pending).
    if (filters.view !== "all") query = query.or("result.is.null,result.eq.pass");
    if (filters.view === "exam" && ready) query = query.not("exam_date", "is", null);
    if (filters.grade === "none") query = query.is("grade", null);
    else if (filters.grade) query = query.eq("grade", Number(filters.grade));
    if (code?.exact) query = query.eq("serial", code.serial);
    else if (code) query = query.or([`serial.eq.${code.serial}`, ...textMatch].join(","));
    else if (textMatch.length) query = query.or(textMatch.join(","));
    return query;
  };

  const from = (filters.page - 1) * JOBS_PAGE_SIZE;
  const [matched, allRes, upcoming, examRes] = await Promise.all([
    // Every matching job: the order (exam dates first, then earliest applied, failed last)
    // mixes several rules, so it's sorted here and then cut into pages.
    readAll<JobApplication>((a, b) => matching().order("id").range(a, b)),
    // Small columns of every job, for the tiles, pipeline and filter counts.
    supabase.from("job_applications").select("status, result, grade"),
    ready ? getUpcomingExams(today, 4) : Promise.resolve([]),
    ready
      ? supabase.from("job_applications").select("id", { count: "exact", head: true }).not("exam_date", "is", null).or("result.is.null,result.eq.pass")
      : Promise.resolve({ count: 0, error: null }),
  ]);
  if (allRes.error) throw allRes.error;
  if (examRes.error) throw examRes.error;

  const summary = emptySummary();
  summary.withExam = examRes.count ?? 0;
  for (const j of allRes.data) {
    summary.total += 1;
    summary.byStatus[j.status] += 1;
    if (j.result === "pass") summary.passed += 1;
    else if (j.result === "fail") summary.failed += 1;
    else if (j.status !== "not_appeared") summary.active += 1;
    const g = j.grade === null ? "none" : String(j.grade);
    summary.byGrade[g] = (summary.byGrade[g] ?? 0) + 1;
  }

  const total = matched.length;
  // Past the last page this is empty; the caller redirects using the real count.
  const shaped: JobApplication[] = matched.map((j) => ({
    ...j,
    exam_date: j.exam_date ?? null,
    circular_url: j.circular_url ?? null,
    notes: j.notes ?? null,
    serial: j.serial ?? 0,
    post_no: j.post_no ?? null,
  }));
  const jobs = sortJobs(shaped, filters.view, today).slice(from, from + JOBS_PAGE_SIZE);

  return {
    jobs,
    total,
    page: filters.page,
    pageCount: Math.max(1, Math.ceil(total / JOBS_PAGE_SIZE)),
    setup,
    postNoReady,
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

/** Every application's small columns, for the Stats tab. Null if Jobs isn't set up. */
export async function getJobStats(today: string): Promise<JobStats | null> {
  const supabase = await createClient();
  const probe = await supabase.from("job_applications").select("exam_date").limit(1);
  if (probe.error && isMissingTable(probe.error.code)) return null;
  const withExam = !probe.error;
  const rows = await readAll<JobStatRow>((a, b) =>
    supabase
      .from("job_applications")
      .select(withExam ? "status, result, grade, organization, apply_date, exam_date" : "status, result, grade, organization, apply_date")
      .order("id")
      .range(a, b)
      .overrideTypes<JobStatRow[], { merge: false }>(),
  );
  return jobStats(rows.map((r) => ({ ...r, exam_date: r.exam_date ?? null })), today);
}
