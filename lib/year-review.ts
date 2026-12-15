import "server-only";
import { createClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/data";
import { dayStart } from "@/lib/dates";
import { buildYearReview, type YearInput, type YearReview } from "@/lib/year-rules";

/**
 * Reads one calendar year from every module and sums it up. A module that isn't set up
 * (or can't be read) is left out rather than failing the page.
 */
export async function getYearReview(year: number, today: string): Promise<YearReview> {
  const supabase = await createClient();
  const first = `${year}-01-01`;
  const next = `${year + 1}-01-01`;
  const start = dayStart(first);
  const end = dayStart(next);
  /** Rows of an optional module: null if it's missing or fails. */
  const optional = <T,>(read: () => Promise<T>): Promise<T | null> => read().catch(() => null);

  type Session = { started_at: string; ended_at: string | null; task: { category_id: string } | null };
  const [sessions, categories, habits, habitLogs, jobs, notes, todos, moneyEntries, moneyCategories] = await Promise.all([
    readAll<Session>((a, b) =>
      supabase
        .from("time_sessions")
        .select("started_at, ended_at, task:tasks(category_id)")
        .lt("started_at", end.toISOString())
        .or(`ended_at.is.null,ended_at.gt.${start.toISOString()}`)
        .order("started_at")
        .range(a, b)
        .overrideTypes<Session[], { merge: false }>(),
    ),
    supabase.from("categories").select("id, name, color").then((r) => r.data ?? []),
    optional(async () => {
      const r = await supabase.from("habits").select("id, name, kind, units, days, created_at");
      if (r.error) throw r.error;
      return r.data as NonNullable<YearInput["habits"]>;
    }),
    optional(() => readAll<YearInput["habitLogs"][number]>((a, b) => supabase.from("habit_logs").select("habit_id, day, status, value").gte("day", first).lt("day", next).order("id").range(a, b))),
    optional(() => readAll<NonNullable<YearInput["jobs"]>[number]>((a, b) => supabase.from("job_applications").select("apply_date, result").gte("apply_date", first).lt("apply_date", next).order("id").range(a, b))),
    optional(() => readAll<NonNullable<YearInput["notes"]>[number]>((a, b) => supabase.from("notes").select("day, emotion, mood").gte("day", first).lt("day", next).order("id").range(a, b))).then(
      // Before 010 there is no emotion column: try again with mood only.
      (rows) => rows ?? optional(() => readAll<NonNullable<YearInput["notes"]>[number]>((a, b) => supabase.from("notes").select("day, mood").gte("day", first).lt("day", next).order("id").range(a, b))),
    ),
    optional(() =>
      readAll<NonNullable<YearInput["todos"]>[number]>((a, b) =>
        supabase.from("todos").select("completed_at").gte("completed_at", start.toISOString()).lt("completed_at", end.toISOString()).order("id").range(a, b),
      ),
    ),
    optional(() =>
      readAll<NonNullable<YearInput["money"]>["entries"][number]>((a, b) =>
        supabase.from("money_entries").select("kind, amount_poisha, fee_poisha, category_id, day").gte("day", first).lt("day", next).order("id").range(a, b),
      ),
    ),
    optional(async () => {
      const r = await supabase.from("money_categories").select("id, name, color");
      if (r.error) throw r.error;
      return r.data;
    }),
  ]);

  return buildYearReview(year, today, {
    sessions: sessions.map((s) => ({ started_at: s.started_at, ended_at: s.ended_at, category_id: s.task?.category_id ?? null })),
    categories,
    habits,
    habitLogs: habitLogs ?? [],
    jobs,
    notes,
    todos,
    money: moneyEntries && moneyCategories ? { entries: moneyEntries, categories: moneyCategories } : null,
  });
}
