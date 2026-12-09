"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { fail, fromDbError, fromZodError, type ActionResult } from "@/lib/action-result";
import { dateSchema, idSchema } from "@/lib/validation";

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
});
export type TodoInput = z.input<typeof todoSchema>;

export async function createTodo(input: TodoInput): Promise<ActionResult> {
  const parsed = todoSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const v = parsed.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("todos").insert({ title: v.title, notes: v.notes, priority: v.priority, due_date: v.dueDate });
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
    .update({ title: v.title, notes: v.notes, priority: v.priority, due_date: v.dueDate })
    .eq("id", id);
  if (error) return fromDbError(error, "Couldn't save the to-do.");
  refresh();
  return { ok: true };
}

export async function setTodoDone(id: string, done: boolean): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid to-do");
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("todos")
    .update({ completed_at: done ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return fromDbError(error, "Couldn't update the to-do.");
  refresh();
  return { ok: true };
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
