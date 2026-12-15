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
    post_no: v.postNo,
    prep_category_id: v.prepCategoryId,
    grade: v.grade,
    apply_date: v.applyDate,
    status: v.status,
    result: v.result,
    exam_date: v.examDate,
    circular_url: v.circularUrl,
    notes: v.notes,
  };

  const run = (values: Partial<typeof fields>) =>
    id === null
      ? supabase.from("job_applications").insert(values as typeof fields).select("id")
      : supabase.from("job_applications").update(values).eq("id", id).select("id");
  let { data, error } = await run(fields);

  // PGRST204 / 42703: a column is missing. First try without the study category (013 not run),
  // then also without Post No. (011), then without the 005 columns.
  let leftOutPrep = false;
  let leftOutPostNo = false;
  if (error?.code === "PGRST204" || error?.code === "42703") {
    const { prep_category_id, ...rest } = fields;
    leftOutPrep = Boolean(prep_category_id);
    ({ data, error } = await run(rest));
  }
  if (error?.code === "PGRST204" || error?.code === "42703") {
    const { post_no, prep_category_id, ...rest } = fields;
    void prep_category_id;
    leftOutPostNo = Boolean(post_no);
    ({ data, error } = await run(rest));
  }
  // Save the basic fields anyway, and say what was left out.
  if (error?.code === "PGRST204" || error?.code === "42703") {
    const { exam_date, circular_url, notes, post_no, prep_category_id, ...basic } = fields;
    void post_no;
    void prep_category_id;
    ({ data, error } = await run(basic));
    if (!error && data?.length && (exam_date || circular_url || notes)) {
      refresh();
      return fail("Saved, except the exam date, link and notes: run supabase/005_job_exam_dates.sql in Supabase to enable them.");
    }
  }
  if (error) return fromDbError(error, id === null ? "Couldn't add the job." : "Couldn't save the job.");
  if (!data?.length) return fail("Couldn't save the job. Reload and try again.");
  refresh();
  if (leftOutPostNo) return fail("Saved, except the Post No.: run supabase/011_job_post_no_emotions.sql in Supabase to enable it.");
  if (leftOutPrep) return fail("Saved, except the study category: run supabase/013_job_prep_category.sql in Supabase to enable it.");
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
