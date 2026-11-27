import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { JobApplication } from "@/lib/database.types";
import { daysUntil } from "@/lib/job-meta";

/** Which SQL file still needs running: none, 004 (the table) or 005 (exam date columns). */
export type JobsSetup = "ok" | "table" | "columns";

const isMissingTable = (code?: string) => code === "42P01" || code === "PGRST205";
const isMissingColumn = (code?: string) => code === "42703" || code === "PGRST204";

/** All of the user's job applications, newest apply date first. */
export async function getJobs(): Promise<{ jobs: JobApplication[]; setup: JobsSetup }> {
  const supabase = await createClient();
  const [list, probe] = await Promise.all([
    supabase.from("job_applications").select("*").order("apply_date", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("job_applications").select("exam_date").limit(1),
  ]);
  if (list.error) {
    if (isMissingTable(list.error.code)) return { jobs: [], setup: "table" };
    throw list.error;
  }
  const setup: JobsSetup = probe.error && isMissingColumn(probe.error.code) ? "columns" : "ok";
  // Before 005 runs, rows lack the new fields; fill them so the UI can rely on them.
  const jobs: JobApplication[] = list.data.map((j) => ({
    ...j,
    exam_date: j.exam_date ?? null,
    circular_url: j.circular_url ?? null,
    notes: j.notes ?? null,
  }));
  return { jobs, setup };
}

export type UpcomingExam = Pick<JobApplication, "id" | "title" | "organization" | "post_name" | "status" | "exam_date"> & {
  daysLeft: number;
};

/** Exams from today on, for applications still waiting on a result. Empty if Jobs isn't set up. */
export async function getUpcomingExams(today: string, limit = 3): Promise<UpcomingExam[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("job_applications")
    .select("id, title, organization, post_name, status, exam_date")
    .gte("exam_date", today)
    .is("result", null)
    .order("exam_date")
    .limit(limit);
  if (error) {
    if (isMissingTable(error.code) || isMissingColumn(error.code)) return [];
    throw error;
  }
  return data.map((j) => ({ ...j, daysLeft: daysUntil(j.exam_date!, today) }));
}
