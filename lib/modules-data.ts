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
  // The to-dos and the 009 check at once. Repeats need 009_repeats.sql; until then the option stays hidden.
  const [todos, repeatProbe] = await Promise.all([
    readAll<Todo>((a, b) => supabase.from("todos").select("*").order("created_at", { ascending: false }).range(a, b)).catch((e: { code?: string }) => {
      if (missingTable(e)) return null;
      throw e;
    }),
    supabase.from("todos").select("repeat").limit(1),
  ]);
  if (!todos) return { ready: false };
  return { ready: true, todos, repeatReady: !repeatProbe.error };
}

/** Every note, newest day first (the editor loads the body from here too). */
export async function getNotes(): Promise<Ready<{ notes: Note[]; emotionReady: boolean; allEmotions: boolean }>> {
  const supabase = await createClient();
  const [notes, emotionProbe, postNoProbe] = await Promise.all([
    readAll<Note>((a, b) =>
      supabase.from("notes").select("*").order("day", { ascending: false }).order("updated_at", { ascending: false }).range(a, b),
    ).catch((e: { code?: string }) => {
      if (missingTable(e)) return null;
      throw e;
    }),
    // The emotion column comes with 010_habit_kinds_emotions.sql.
    supabase.from("notes").select("emotion").limit(1),
    // 011 lets notes hold every emotion; it also adds job_applications.post_no, which is easy to check.
    supabase.from("job_applications").select("post_no").limit(1),
  ]);
  if (!notes) return { ready: false };
  const emotionReady = !emotionProbe.error;
  return { ready: true, notes, emotionReady, allEmotions: emotionReady && !postNoProbe.error };
}
