"use server";

import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { fail, fromDbError, fromZodError, type ActionResult } from "@/lib/action-result";
import { dateSchema, idSchema } from "@/lib/validation";
import type { Note } from "@/lib/database.types";
import { EMOTION_VALUES } from "@/lib/emotions";

// Notes save as you type, so these actions don't refresh the page: the editor keeps
// its own copy of the list and updates it from what the server returns.

export async function createNote(day: string): Promise<ActionResult<Note>> {
  if (!dateSchema.safeParse(day).success) return fail("Pick a date");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("notes").insert({ day }).select("*").single();
  if (error) return fromDbError(error, "Couldn't create the note.");
  return { ok: true, data };
}

const noteSchema = z.object({
  day: dateSchema,
  title: z.string().max(200, "Up to 200 characters"),
  body: z.string().max(50000, "This note is too long"),
  // Sent only once 010_habit_kinds_emotions.sql has added the column.
  emotion: z.enum(EMOTION_VALUES).nullable().optional(),
  pinned: z.boolean(),
});
export type NoteInput = z.input<typeof noteSchema>;

export async function saveNote(id: string, input: NoteInput): Promise<ActionResult<Note>> {
  if (!idSchema.safeParse(id).success) return fail("Invalid note");
  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("notes").update(parsed.data).eq("id", id).select("*").single();
  // 23514: the database still only allows the first eleven emotions (011 not run yet).
  if (error?.code === "23514" && parsed.data.emotion) {
    return fail("To use this emotion, run supabase/011_job_post_no_emotions.sql in Supabase once.");
  }
  if (error) return fromDbError(error, "Couldn't save the note.");
  return { ok: true, data };
}

export async function deleteNote(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid note");
  const { supabase } = await requireUser();
  const { error } = await supabase.from("notes").delete().eq("id", id);
  if (error) return fromDbError(error, "Couldn't delete the note.");
  return { ok: true };
}
