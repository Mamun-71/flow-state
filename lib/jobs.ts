import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { JobApplication, JobStatus } from "@/lib/database.types";
import { readAll } from "@/lib/data";
import { JOBS_PAGE_SIZE, JOB_VIEWS, daysUntil, jobStats, sortJobs, type JobStatRow, type JobStats, type JobView } from "@/lib/job-meta";
import { JOB_GRADES } from "@/lib/validation";
import { dayStart, weekStart } from "@/lib/dates";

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
  /** The study category linked to the exam, with its time this week (Friday to now). */
  prep?: { name: string; color: string | null; weekSeconds: number } | null;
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
  /** Study categories to link an exam to; empty until 013_job_prep_category.sql is run. */
  prepCategories: { id: string; name: string; color: string | null }[];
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

  // Is everything set up? Usually yes: one check for every column, together with the
  // categories. Only if it fails, check step by step (table 004, 005/006, 011, 013).
  const [all, categoriesRes] = await Promise.all([
    supabase.from("job_applications").select("serial, exam_date, post_no, prep_category_id").limit(1),
    supabase.from("categories").select("id, name, color").order("name"),
  ]);
  const probe = all.error ? await supabase.from("job_applications").select("serial, exam_date").limit(1) : all;
  if (probe.error && isMissingTable(probe.error.code)) {
    return { jobs: [], total: 0, page: 1, pageCount: 1, setup: "table", postNoReady: false, prepCategories: [], summary: emptySummary(), upcoming: [] };
  }
  if (probe.error && !isMissingColumn(probe.error.code)) throw probe.error;
  const setup: JobsSetup = probe.error ? "columns" : "ok";
  const ready = setup === "ok";
  const postNoReady = ready && (!all.error || !(await supabase.from("job_applications").select("post_no").limit(1)).error);
  const prepReady = ready && (!all.error || !(await supabase.from("job_applications").select("prep_category_id").limit(1)).error);
  const prepCategories = prepReady ? (categoriesRes.data ?? []) : [];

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
    readAll<Pick<JobApplication, "status" | "result" | "grade">>((a, b) => supabase.from("job_applications").select("status, result, grade").order("id").range(a, b)),
    ready ? getUpcomingExams(today, 4) : Promise.resolve([]),
    ready
      ? supabase.from("job_applications").select("id", { count: "exact", head: true }).not("exam_date", "is", null).or("result.is.null,result.eq.pass")
      : Promise.resolve({ count: 0, error: null }),
  ]);
  if (examRes.error) throw examRes.error;

  const summary = emptySummary();
  summary.withExam = examRes.count ?? 0;
  for (const j of allRes) {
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
    prepCategories,
    summary,
    upcoming,
  };
}

/** Exams from today on, for applications still waiting on a result. Empty if Jobs isn't set up. */
export async function getUpcomingExams(today: string, limit = 3): Promise<UpcomingExam[]> {
  const supabase = await createClient();
  const base = "id, serial, title, organization, post_name, status, exam_date";
  const query = (columns: string) =>
    supabase.from("job_applications").select(columns).gte("exam_date", today).is("result", null).order("exam_date").limit(limit).overrideTypes<ExamRow[], { merge: false }>();
  // With the linked study category (013); without it if that step isn't run yet.
  let { data, error } = await query(`${base}, prep:categories(id, name, color)`);
  if (error && (isMissingColumn(error.code) || error.code === "PGRST200")) ({ data, error } = await query(base));
  if (error) {
    if (isMissingTable(error.code) || isMissingColumn(error.code)) return [];
    throw error;
  }
  const rows = data ?? [];
  const linked = [...new Set(rows.flatMap((j) => (j.prep ? [j.prep.id] : [])))];
  const week = linked.length ? await secondsByCategorySince(weekStart(today), linked) : new Map<string, number>();
  return rows.map(({ prep, ...j }) => ({
    ...j,
    serial: j.serial ?? null,
    daysLeft: daysUntil(j.exam_date!, today),
    prep: prep ? { name: prep.name, color: prep.color, weekSeconds: Math.round(week.get(prep.id) ?? 0) } : null,
  }));
}

type ExamRow = Pick<JobApplication, "id" | "title" | "organization" | "post_name" | "status" | "exam_date"> & {
  serial: number | null;
  prep?: { id: string; name: string; color: string | null } | null;
};

/** Seconds studied per category from the start of `fromDay` until now, for the given categories. */
async function secondsByCategorySince(fromDay: string, categoryIds: string[]): Promise<Map<string, number>> {
  const supabase = await createClient();
  const start = dayStart(fromDay);
  const now = new Date();
  const rows = await readAll<{ started_at: string; ended_at: string | null; tasks: { category_id: string } | null }>((a, b) =>
    supabase
      .from("time_sessions")
      .select("started_at, ended_at, tasks!inner(category_id)")
      .in("tasks.category_id", categoryIds)
      .or(`ended_at.is.null,ended_at.gt.${start.toISOString()}`)
      .order("started_at")
      .range(a, b)
      .overrideTypes<{ started_at: string; ended_at: string | null; tasks: { category_id: string } | null }[], { merge: false }>(),
  );
  const out = new Map<string, number>();
  for (const s of rows) {
    if (!s.tasks) continue;
    const from = Math.max(Date.parse(s.started_at), start.getTime());
    const to = s.ended_at ? Date.parse(s.ended_at) : now.getTime();
    if (to > from) out.set(s.tasks.category_id, (out.get(s.tasks.category_id) ?? 0) + (to - from) / 1000);
  }
  return out;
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
