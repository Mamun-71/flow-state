import "server-only";
import { createClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/data";
import type { Note, Todo } from "@/lib/database.types";

/** The new module tables don't exist yet (supabase/008_money_todo_notes.sql not run). */
export function missingTable(error: { code?: string } | null) {
  return error?.code === "PGRST205" || error?.code === "42P01";
}

export type Ready<T> = { ready: false } | ({ ready: true } & T);

/** Every to-do (personal scale), open ones first by due date. */
export async function getTodos(): Promise<Ready<{ todos: Todo[]; repeatReady: boolean }>> {
  const supabase = await createClient();
  const probe = await supabase.from("todos").select("id").limit(1);
  if (missingTable(probe.error)) return { ready: false };
  if (probe.error) throw probe.error;
  const todos = await readAll<Todo>((a, b) =>
    supabase.from("todos").select("*").order("created_at", { ascending: false }).range(a, b),
  );
  // Repeats need 009_repeats.sql; until then the option stays hidden.
  const repeatProbe = await supabase.from("todos").select("repeat").limit(1);
  return { ready: true, todos, repeatReady: !repeatProbe.error };
}

/** Every note, newest day first (the editor loads the body from here too). */
export async function getNotes(): Promise<Ready<{ notes: Note[]; emotionReady: boolean; allEmotions: boolean }>> {
  const supabase = await createClient();
  const probe = await supabase.from("notes").select("id").limit(1);
  if (missingTable(probe.error)) return { ready: false };
  if (probe.error) throw probe.error;
  const notes = await readAll<Note>((a, b) =>
    supabase.from("notes").select("*").order("day", { ascending: false }).order("updated_at", { ascending: false }).range(a, b),
  );
  // The emotion column comes with 010_habit_kinds_emotions.sql.
  const emotionReady = !(await supabase.from("notes").select("emotion").limit(1)).error;
  // 011 lets notes hold every emotion; it also adds job_applications.post_no, which is easy to check.
  const allEmotions = emotionReady && !(await supabase.from("job_applications").select("post_no").limit(1)).error;
  return { ready: true, notes, emotionReady, allEmotions };
}
