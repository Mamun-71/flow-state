"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { fail, fromDbError, fromZodError, type ActionResult } from "@/lib/action-result";
import { dateSchema, idSchema } from "@/lib/validation";
import { todayStr } from "@/lib/dates";
import { EDIT_WINDOW_DAYS, MAX_UNITS, REST_DAYS_PER_MONTH, canEditDay, statusFor } from "@/lib/habit-rules";

const habitSchema = z
  .object({
    name: z.string().trim().min(1, "Give the habit a name").max(80, "Up to 80 characters"),
    kind: z.enum(["units", "check", "avoid"]),
    // Do by unit: each unit's name, e.g. Fajr, Dhuhr… or 1, 2, 3…
    units: z
      .array(z.string().trim().min(1, "Name every unit").max(20, "Up to 20 characters a unit"))
      .max(MAX_UNITS, `Up to ${MAX_UNITS} units`)
      .optional(),
    unit: z
      .string()
      .trim()
      .max(20, "Up to 20 characters")
      .optional()
      .transform((v) => (v ? v : null)),
    days: z.number().int().min(1, "Pick at least one day").max(127),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .nullable()
      .optional(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "units" && (v.units?.length ?? 0) < 1) ctx.addIssue({ code: "custom", path: ["units"], message: "Add at least one unit" });
  })
  .transform((v) => ({
    ...v,
    units: v.kind === "units" ? v.units! : null,
    target: v.kind === "units" ? v.units!.length : 1,
    unit: v.kind === "units" ? v.unit : null,
  }));
export type HabitInput = z.input<typeof habitSchema>;

export async function createHabit(input: HabitInput): Promise<ActionResult> {
  const parsed = habitSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { supabase } = await requireUser();
  const { data: last } = await supabase
    .from("habits")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("habits").insert({ ...parsed.data, sort_order: (last?.sort_order ?? -1) + 1 });
  if (error) return fromDbError(error, "Couldn't add the habit.");
  refresh();
  return { ok: true };
}

export async function updateHabit(id: string, input: HabitInput): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid habit");
  const parsed = habitSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("habits").update(parsed.data).eq("id", id);
  if (error) return fromDbError(error, "Couldn't save the habit.");
  refresh();
  return { ok: true };
}

/** Archive hides a habit from daily check-in but keeps its history; restore brings it back. */
export async function setHabitArchived(id: string, archived: boolean): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid habit");
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("habits")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return fromDbError(error, "Couldn't update the habit.");
  refresh();
  return { ok: true };
}

export async function deleteHabit(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid habit");
  const { supabase } = await requireUser();
  const { error } = await supabase.from("habits").delete().eq("id", id);
  if (error) return fromDbError(error, "Couldn't delete the habit.");
  refresh();
  return { ok: true };
}

const logSchema = z.object({
  habitId: idSchema,
  day: dateSchema,
  /** "rest" (planned day off) or "missed" set directly; otherwise the status comes from the entry. */
  mark: z.enum(["rest", "missed"]).optional(),
  // Do by unit: positions of the units done. Do by check: checked. Avoid: clean or not.
  done: z.array(z.number().int().min(0).max(MAX_UNITS - 1)).max(MAX_UNITS).optional(),
  checked: z.boolean().optional(),
  clean: z.boolean().optional(),
});
export type HabitLogInput = z.input<typeof logSchema>;

/** Save (or clear) one habit's check-in for one day. */
export async function logHabit(input: HabitLogInput): Promise<ActionResult> {
  const parsed = logSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const v = parsed.data;
  if (!canEditDay(v.day, todayStr())) {
    return fail(`You can check in for today and the ${EDIT_WINDOW_DAYS} days before.`);
  }

  const { supabase } = await requireUser();
  const { data: habit, error: habitError } = await supabase
    .from("habits")
    .select("id, kind, units")
    .eq("id", v.habitId)
    .single();
  if (habitError) return fromDbError(habitError, "Couldn't find the habit.");

  let next: { status: "kept" | "partial" | "missed" | "rest"; value: number; detail: { done?: number[] } } | null;
  if (v.mark === "rest") {
    const [y, m] = v.day.split("-").map(Number);
    const monthStart = `${v.day.slice(0, 7)}-01`;
    const nextMonthStart = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
    const { count } = await supabase
      .from("habit_logs")
      .select("id", { count: "exact", head: true })
      .eq("habit_id", habit.id)
      .eq("status", "rest")
      .gte("day", monthStart)
      .lt("day", nextMonthStart)
      .neq("day", v.day);
    if ((count ?? 0) >= REST_DAYS_PER_MONTH) {
      return fail(`You've used this month's ${REST_DAYS_PER_MONTH} rest days for this habit.`);
    }
    next = { status: "rest", value: 0, detail: {} };
  } else if (v.mark === "missed") {
    next = { status: "missed", value: 0, detail: {} };
  } else {
    next = statusFor(habit.kind, habit.units?.length ?? 0, { done: v.done, checked: v.checked, clean: v.clean });
  }

  if (!next) {
    const { error } = await supabase.from("habit_logs").delete().eq("habit_id", habit.id).eq("day", v.day);
    if (error) return fromDbError(error, "Couldn't clear the check-in.");
  } else {
    const { error } = await supabase.from("habit_logs").upsert(
      {
        habit_id: habit.id,
        day: v.day,
        status: next.status,
        value: next.value,
        detail: next.detail,
      },
      { onConflict: "habit_id,day" },
    );
    if (error) return fromDbError(error, "Couldn't save the check-in.");
  }

  refresh();
  return { ok: true };
}
