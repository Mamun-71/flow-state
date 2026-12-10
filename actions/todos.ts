"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { fail, fromDbError, fromZodError, type ActionResult } from "@/lib/action-result";
import { dateSchema, idSchema } from "@/lib/validation";
import { todayStr } from "@/lib/dates";
import { nextDue } from "@/lib/repeat-rules";
import type { Todo } from "@/lib/database.types";

const todoSchema = z.object({
  title: z.string().trim().min(1, "Write the to-do").max(200, "Up to 200 characters"),
  notes: z
    .string()
    .trim()
    .max(2000, "Up to 2000 characters")
    .optional()
    .transform((v) => (v ? v : null)),
  priority: z.number().int().min(0).max(3),
  dueDate: dateSchema.nullable(),
  // Left out (undefined) by callers that don't know about repeats, so older databases still work.
  repeat: z.enum(["daily", "weekly", "monthly", "yearly"]).nullable().optional(),
});
export type TodoInput = z.input<typeof todoSchema>;

export async function createTodo(input: TodoInput): Promise<ActionResult> {
  const parsed = todoSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const v = parsed.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("todos").insert(row(v));
  if (error) return fromDbError(error, "Couldn't add the to-do.");
  refresh();
  return { ok: true };
}

export async function updateTodo(id: string, input: TodoInput): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid to-do");
  const parsed = todoSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const v = parsed.data;
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("todos")
    .update(row(v))
    .eq("id", id);
  if (error) return fromDbError(error, "Couldn't save the to-do.");
  refresh();
  return { ok: true };
}

/** The columns to write. A repeat always has a start date: today, if none was picked. */
function row(v: z.output<typeof todoSchema>) {
  const base = { title: v.title, notes: v.notes, priority: v.priority, due_date: v.repeat && !v.dueDate ? todayStr() : v.dueDate };
  return v.repeat === undefined ? base : { ...base, repeat: v.repeat };
}

/**
 * Tick a to-do off (or back on). Ticking off a repeating one adds the next, due on its next
 * date; un-ticking takes that next one away again if it hasn't been done yet.
 */
export async function setTodoDone(id: string, done: boolean): Promise<ActionResult<{ nextDue: string | null }>> {
  if (!idSchema.safeParse(id).success) return fail("Invalid to-do");
  const { supabase } = await requireUser();
  const { data: todo, error: readError } = await supabase.from("todos").select("*").eq("id", id).maybeSingle<Todo>();
  if (readError) return fromDbError(readError, "Couldn't update the to-do.");
  if (!todo) return fail("That to-do is gone.");

  const { error } = await supabase
    .from("todos")
    .update({ completed_at: done ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return fromDbError(error, "Couldn't update the to-do.");

  let next: string | null = null;
  if (todo.repeat) {
    if (done) {
      next = nextDue(todo.due_date, todo.repeat, todayStr());
      // The unique spawned_from index makes a double tick add only one.
      const { error: spawnError } = await supabase.from("todos").upsert(
        { title: todo.title, notes: todo.notes, priority: todo.priority, due_date: next, repeat: todo.repeat, spawned_from: todo.id },
        { onConflict: "spawned_from", ignoreDuplicates: true },
      );
      if (spawnError) return fromDbError(spawnError, "Done, but the next one couldn't be added.");
    } else {
      const { error: undoError } = await supabase.from("todos").delete().eq("spawned_from", id).is("completed_at", null);
      if (undoError) return fromDbError(undoError, "Couldn't take back the next one.");
    }
  }
  refresh();
  return { ok: true, data: { nextDue: next } };
}

export async function deleteTodo(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid to-do");
  const { supabase } = await requireUser();
  const { error } = await supabase.from("todos").delete().eq("id", id);
  if (error) return fromDbError(error, "Couldn't delete the to-do.");
  refresh();
  return { ok: true };
}

/** Remove every completed to-do. */
export async function clearCompletedTodos(): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("todos").delete().not("completed_at", "is", null);
  if (error) return fromDbError(error, "Couldn't clear completed to-dos.");
  refresh();
  return { ok: true };
}
