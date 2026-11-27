import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { JobApplication } from "@/lib/database.types";

/**
 * All of the user's job applications, newest apply date first.
 * `needsSetup` is true when supabase/004_jobs.sql hasn't been run yet.
 */
export async function getJobs(): Promise<{ jobs: JobApplication[]; needsSetup: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("job_applications")
    .select("*")
    .order("apply_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) {
    // 42P01: relation doesn't exist; PGRST205: not in the API schema cache.
    if (error.code === "42P01" || error.code === "PGRST205") return { jobs: [], needsSetup: true };
    throw error;
  }
  return { jobs: data, needsSetup: false };
}
