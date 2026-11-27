"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { idSchema, jobSchema, type JobFormInput } from "@/lib/validation";
import { fail, fromDbError, fromZodError, type ActionResult } from "@/lib/action-result";

/** Add (id = null) or edit a job application. */
export async function saveJob(id: string | null, input: JobFormInput): Promise<ActionResult<{ id: string }>> {
  if (id !== null && !idSchema.safeParse(id).success) return fail("Invalid job");
  const parsed = jobSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const v = parsed.data;
  const { supabase } = await requireUser();

  const fields = {
    title: v.title,
    organization: v.organization,
    post_name: v.postName,
    grade: v.grade,
    apply_date: v.applyDate,
    status: v.status,
    result: v.result,
  };

  const query =
    id === null
      ? supabase.from("job_applications").insert(fields).select("id")
      : supabase.from("job_applications").update(fields).eq("id", id).select("id");
  const { data, error } = await query;
  if (error) return fromDbError(error, id === null ? "Couldn't add the job." : "Couldn't save the job.");
  if (!data?.length) return fail("Couldn't save the job. Reload and try again.");
  refresh();
  return { ok: true, data: { id: data[0].id } };
}

export async function deleteJob(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid job");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("job_applications").delete().eq("id", id).select("id");
  if (error) return fromDbError(error, "Couldn't delete the job.");
  if (!data.length) return fail("Couldn't delete the job. Reload and try again.");
  refresh();
  return { ok: true };
}
