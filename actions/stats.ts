"use server";

import { requireUser } from "@/lib/supabase/server";
import { readAll } from "@/lib/data";
import { addDays, dayStart, isDateStr } from "@/lib/dates";
import { studyDay, type StudyDay, type StudyDaySession } from "@/lib/study-day";

/** What was studied on one day, for the calendar on Statistics. Read only. */
export async function getStudyDay(day: string): Promise<{ ok: true; data: StudyDay } | { ok: false; error: string }> {
  if (!isDateStr(day)) return { ok: false, error: "Pick a valid day" };
  try {
    const { supabase } = await requireUser();
    const start = dayStart(day);
    const end = dayStart(addDays(day, 1));
    const sessions = await readAll<StudyDaySession>((from, to) =>
      supabase
        .from("time_sessions")
        .select("started_at, ended_at, task:tasks(id, title, category:categories(name, color), subcategory:subcategories(name))")
        .lt("started_at", end.toISOString())
        .or(`ended_at.is.null,ended_at.gt.${start.toISOString()}`)
        .order("started_at")
        .range(from, to)
        .overrideTypes<StudyDaySession[], { merge: false }>(),
    );
    return { ok: true, data: studyDay(day, start, end, sessions) };
  } catch {
    return { ok: false, error: "Couldn't load this day. Try again." };
  }
}
