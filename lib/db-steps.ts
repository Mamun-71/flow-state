import "server-only";
import { createClient } from "@/lib/supabase/server";
import { stateOf, type StepState } from "@/lib/db-step-rules";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Probe = PromiseLike<{ error: { code?: string } | null }>;

export type DbStep = { file: string; what: string; state: StepState };

/**
 * The SQL steps in supabase/, in order, each with a harmless read that only works once
 * the step has been run (a table, column or function it adds). Nothing is written.
 */
const STEPS: { file: string; what: string; probes: (s: Supabase) => Probe[] }[] = [
  { file: "002_users_and_admin.sql", what: "Users and the admin role", probes: (s) => [s.from("profiles").select("id").limit(1)] },
  {
    file: "003_editable_actual_time.sql",
    what: "Editing a task's actual time",
    // A made-up task: the function stops at "Task not found" before changing anything.
    probes: (s) => [s.rpc("set_task_actual", { p_task_id: "00000000-0000-0000-0000-000000000000", p_seconds: 0, p_anchor: new Date().toISOString() })],
  },
  { file: "004_jobs.sql", what: "Jobs", probes: (s) => [s.from("job_applications").select("id").limit(1)] },
  { file: "005_job_exam_dates.sql", what: "Exam dates, circular links and notes on jobs", probes: (s) => [s.from("job_applications").select("exam_date").limit(1)] },
  { file: "006_job_serial.sql", what: "Job IDs (Job#1, Job#2 …)", probes: (s) => [s.from("job_applications").select("serial").limit(1)] },
  { file: "007_habits.sql", what: "Habits", probes: (s) => [s.from("habits").select("id").limit(1), s.from("habit_logs").select("id").limit(1)] },
  {
    file: "008_money_todo_notes.sql",
    what: "Money, To-Do and Notes",
    probes: (s) => [s.from("money_entries").select("id").limit(1), s.from("todos").select("id").limit(1), s.from("notes").select("id").limit(1)],
  },
  { file: "009_repeats.sql", what: "Repeating to-dos and money entries", probes: (s) => [s.from("todos").select("repeat").limit(1), s.from("money_recurring").select("id").limit(1)] },
  {
    file: "010_habit_kinds_emotions.sql",
    what: "Habit kinds (by unit, by check, avoid) and emotions",
    probes: (s) => [s.from("habits").select("units").limit(1), s.from("notes").select("emotion").limit(1)],
  },
  { file: "011_job_post_no_emotions.sql", what: "Post No. on jobs and the new emotions", probes: (s) => [s.from("job_applications").select("post_no").limit(1)] },
  { file: "012_study_goal.sql", what: "A daily study goal", probes: (s) => [s.from("profiles").select("study_goal_minutes").limit(1)] },
  { file: "013_job_prep_category.sql", what: "Linking a job exam to a study category", probes: (s) => [s.from("job_applications").select("prep_category_id").limit(1)] },
  { file: "014_speed.sql", what: "Faster totals in the timer bar", probes: (s) => [s.rpc("study_totals", { p_today: "2000-01-01", p_week_start: "2000-01-01", p_tz: "UTC" })] },
];

/** Which steps have been run, checked all at once. */
export async function getDbSteps(): Promise<DbStep[]> {
  const supabase = await createClient();
  return Promise.all(
    STEPS.map(async (step) => {
      const results = await Promise.all(step.probes(supabase));
      return { file: step.file, what: step.what, state: stateOf(results.map((r) => r.error)) };
    }),
  );
}
