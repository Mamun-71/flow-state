import "server-only";
import { emotionOf } from "@/lib/emotions";
import { createClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/data";
import { missingTable } from "@/lib/modules-data";
import { catchUpRecurring } from "@/lib/money";
import { addDays, dayOf, dayStart, splitByDay } from "@/lib/dates";
import { STREAK_MIN_SECONDS } from "@/lib/streak";
import { habitWeek, reviewWeek, type HabitWeek, type ReviewWeek } from "@/lib/review-rules";
import type { HabitKind, HabitStatus, JobStatus } from "@/lib/database.types";

export type WeeklyReview = {
  week: ReviewWeek;
  study: {
    days: { date: string; seconds: number }[];
    total: number;
    /** The week before: all of it, or the same days if this week is still going. */
    prevTotal: number;
    /** Days with at least 30 minutes (the streak rule). */
    studyDays: number;
    best: { date: string; seconds: number } | null;
    subjects: { id: string; name: string; color: string | null; seconds: number }[];
    tasksDone: number;
    prevTasksDone: number;
  };
  money: null | {
    spent: number;
    prevSpent: number;
    earned: number;
    entries: number;
    categories: { id: string; name: string; color: string | null; poisha: number }[];
    biggest: { label: string; poisha: number; day: string } | null;
  };
  habits: null | {
    kept: number;
    scheduled: number;
    prevKept: number;
    prevScheduled: number;
    rows: ({ id: string; name: string; color: string | null; kind: HabitKind } & HabitWeek)[];
  };
  todos: null | { done: number; prevDone: number; added: number; overdue: number; finished: { id: string; title: string }[] };
  notes: null | { daysWritten: number; words: number; emotions: { date: string; emotion: string | null }[] };
  jobs: null | {
    applied: number;
    upcoming: { id: string; title: string; organization: string; status: JobStatus; exam_date: string; serial: number }[];
  };
};

type SessionRow = { started_at: string; ended_at: string | null; task: { category: { id: string; name: string; color: string | null } | null } | null };

/** Everything for one week's review, across every module. Modules not set up yet come back as null. */
export async function getWeeklyReview(weekParam: unknown, today: string): Promise<WeeklyReview> {
  const supabase = await createClient();
  const week = reviewWeek(weekParam, today);
  const { start, end, prevStart } = week;
  // The week before is compared over the same number of days, so a week in progress is fair.
  const prevEnd = addDays(prevStart, week.elapsed - 1);
  const from = dayStart(prevStart);
  const to = dayStart(addDays(end, 1));
  const inWeek = (day: string) => day >= start && day <= end;
  const inPrev = (day: string) => day >= prevStart && day <= prevEnd;

  const [study, money, habits, todos, notes, jobs] = await Promise.all([
    // ── Study ────────────────────────────────────────────────
    (async () => {
      const [sessions, tasks] = await Promise.all([
        readAll<SessionRow>((a, b) =>
          supabase
            .from("time_sessions")
            .select("started_at, ended_at, task:tasks(category:categories(id, name, color))")
            .lt("started_at", to.toISOString())
            .or(`ended_at.is.null,ended_at.gt.${from.toISOString()}`)
            .order("started_at")
            .range(a, b) as unknown as PromiseLike<{ data: SessionRow[] | null; error: { message: string } | null }>,
        ),
        readAll<{ completed_at: string }>((a, b) =>
          supabase
            .from("tasks")
            .select("completed_at")
            .eq("status", "done")
            .gte("completed_at", from.toISOString())
            .lt("completed_at", to.toISOString())
            .order("completed_at")
            .range(a, b) as unknown as PromiseLike<{ data: { completed_at: string }[] | null; error: { message: string } | null }>,
        ),
      ]);
      const now = new Date();
      const perDay = new Map<string, number>();
      const perSubject = new Map<string, { id: string; name: string; color: string | null; seconds: number }>();
      for (const s of sessions) {
        for (const part of splitByDay(new Date(s.started_at), s.ended_at ? new Date(s.ended_at) : now, from, to)) {
          perDay.set(part.day, (perDay.get(part.day) ?? 0) + part.seconds);
          const c = s.task?.category;
          if (c && inWeek(part.day)) {
            const row = perSubject.get(c.id) ?? { ...c, seconds: 0 };
            row.seconds += part.seconds;
            perSubject.set(c.id, row);
          }
        }
      }
      const days = Array.from({ length: 7 }, (_, i) => {
        const date = addDays(start, i);
        return { date, seconds: Math.round(perDay.get(date) ?? 0) };
      });
      let prevTotal = 0;
      for (const [day, s] of perDay) if (inPrev(day)) prevTotal += s;
      const best = days.reduce<{ date: string; seconds: number } | null>((b, d) => (d.seconds > (b?.seconds ?? 59) ? d : b), null);
      const doneDays = tasks.map((t) => dayOf(t.completed_at));
      return {
        days,
        total: days.reduce((a, d) => a + d.seconds, 0),
        prevTotal: Math.round(prevTotal),
        studyDays: days.filter((d) => d.seconds >= STREAK_MIN_SECONDS).length,
        best,
        subjects: [...perSubject.values()].sort((a, b) => b.seconds - a.seconds).slice(0, 5),
        tasksDone: doneDays.filter(inWeek).length,
        prevTasksDone: doneDays.filter(inPrev).length,
      };
    })(),

    // ── Money ────────────────────────────────────────────────
    (async () => {
      type Entry = { kind: string; amount_poisha: number; fee_poisha: number; category_id: string | null; note: string | null; day: string };
      // Repeating bills and salary that came due count too.
      await catchUpRecurring(supabase, today).catch(() => null);
      const res = await supabase.from("money_entries").select("kind, amount_poisha, fee_poisha, category_id, note, day").gte("day", prevStart).lte("day", end);
      if (missingTable(res.error)) return null;
      if (res.error) throw res.error;
      const cats = await supabase.from("money_categories").select("id, name, color");
      if (cats.error) throw cats.error;
      const catBy = new Map(cats.data.map((c) => [c.id, c]));
      const entries = res.data as Entry[];
      const spentOf = (e: Entry) => (e.kind === "expense" ? e.amount_poisha : e.kind === "transfer" ? e.fee_poisha : 0);
      const week = entries.filter((e) => inWeek(e.day));
      const perCat = new Map<string, number>();
      let biggest: { label: string; poisha: number; day: string } | null = null;
      for (const e of week) {
        if (e.kind !== "expense") continue;
        if (e.category_id) perCat.set(e.category_id, (perCat.get(e.category_id) ?? 0) + e.amount_poisha);
        if (!biggest || e.amount_poisha > biggest.poisha) {
          const cat = e.category_id ? catBy.get(e.category_id)?.name : null;
          biggest = { label: e.note || cat || "Expense", poisha: e.amount_poisha, day: e.day };
        }
      }
      return {
        spent: week.reduce((a, e) => a + spentOf(e), 0),
        prevSpent: entries.filter((e) => inPrev(e.day)).reduce((a, e) => a + spentOf(e), 0),
        earned: week.filter((e) => e.kind === "income").reduce((a, e) => a + e.amount_poisha, 0),
        entries: week.length,
        categories: [...perCat]
          .map(([id, poisha]) => ({ id, name: catBy.get(id)?.name ?? "Other", color: catBy.get(id)?.color ?? null, poisha }))
          .sort((a, b) => b.poisha - a.poisha)
          .slice(0, 4),
        biggest,
      };
    })(),

    // ── Habits ───────────────────────────────────────────────
    (async () => {
      const res = await supabase.from("habits").select("id, name, kind, days, color, created_at, archived_at").order("sort_order").order("created_at");
      if (missingTable(res.error)) return null;
      if (res.error) throw res.error;
      // Habits that were live during the week (archived after it started still count).
      const live = res.data.filter((h) => dayOf(h.created_at) <= end && (!h.archived_at || dayOf(h.archived_at) >= start));
      if (live.length === 0) return { kept: 0, scheduled: 0, prevKept: 0, prevScheduled: 0, rows: [] };
      const logs = await readAll<{ habit_id: string; day: string; status: HabitStatus }>((a, b) =>
        supabase.from("habit_logs").select("habit_id, day, status").gte("day", prevStart).lte("day", end).order("day").range(a, b),
      );
      const status = new Map(logs.map((l) => [`${l.habit_id}:${l.day}`, l.status]));
      let prevKept = 0;
      let prevScheduled = 0;
      const rows = live.map((h) => {
        const habit = { days: h.days, createdDay: dayOf(h.created_at) };
        const statusOn = (d: string) => status.get(`${h.id}:${d}`);
        const prev = habitWeek(habit, statusOn, prevStart, today);
        prevKept += prev.kept;
        prevScheduled += prev.scheduled;
        return { id: h.id, name: h.name, color: h.color, kind: h.kind, ...habitWeek(habit, statusOn, start, today) };
      });
      return { kept: rows.reduce((a, r) => a + r.kept, 0), scheduled: rows.reduce((a, r) => a + r.scheduled, 0), prevKept, prevScheduled, rows };
    })(),

    // ── To-Do ────────────────────────────────────────────────
    (async () => {
      const probe = await supabase.from("todos").select("id").limit(1);
      if (missingTable(probe.error)) return null;
      if (probe.error) throw probe.error;
      type Row = { id: string; title: string; due_date: string | null; completed_at: string | null; created_at: string };
      const rows = await readAll<Row>((a, b) => supabase.from("todos").select("id, title, due_date, completed_at, created_at").order("created_at").range(a, b));
      const res = { data: rows };
      const done = res.data.filter((t) => t.completed_at).map((t) => ({ ...t, doneDay: dayOf(t.completed_at!) }));
      const doneInWeek = done.filter((t) => inWeek(t.doneDay)).sort((a, b) => b.completed_at!.localeCompare(a.completed_at!));
      // Overdue as of the end of the week (or today, for the current week).
      const asOf = week.current ? today : end;
      return {
        done: doneInWeek.length,
        prevDone: done.filter((t) => inPrev(t.doneDay)).length,
        added: res.data.filter((t) => inWeek(dayOf(t.created_at))).length,
        overdue: res.data.filter((t) => t.due_date && t.due_date < asOf && (!t.completed_at || dayOf(t.completed_at) > asOf) && dayOf(t.created_at) <= asOf).length,
        finished: doneInWeek.slice(0, 5).map((t) => ({ id: t.id, title: t.title })),
      };
    })(),

    // ── Notes ────────────────────────────────────────────────
    (async () => {
      const res = await supabase.from("notes").select("*").gte("day", start).lte("day", end).order("updated_at");
      if (missingTable(res.error)) return null;
      if (res.error) throw res.error;
      // The latest note's emotion each day (an old 1–5 mood counts as its emotion).
      const felt = new Map<string, string>();
      for (const n of res.data) {
        const e = emotionOf(n);
        if (e) felt.set(n.day, e.value);
      }
      return {
        daysWritten: new Set(res.data.map((n) => n.day)).size,
        words: res.data.reduce((a, n) => a + (n.body.trim() ? n.body.trim().split(/\s+/).length : 0), 0),
        emotions: Array.from({ length: 7 }, (_, i) => {
          const date = addDays(start, i);
          return { date, emotion: felt.get(date) ?? null };
        }),
      };
    })(),

    // ── Jobs ─────────────────────────────────────────────────
    (async () => {
      const applied = await supabase.from("job_applications").select("id", { count: "exact", head: true }).gte("apply_date", start).lte("apply_date", end);
      if (missingTable(applied.error)) return null;
      if (applied.error) throw applied.error;
      // Exams in the week after this one: what to prepare for next.
      const upcoming = await supabase
        .from("job_applications")
        .select("id, title, organization, status, exam_date, serial")
        .gt("exam_date", end)
        .lte("exam_date", addDays(end, 7))
        .is("result", null)
        .order("exam_date")
        .limit(5);
      // Older databases may lack exam_date/serial (006_job_serial.sql); show applications only.
      if (upcoming.error) return { applied: applied.count ?? 0, upcoming: [] };
      return { applied: applied.count ?? 0, upcoming: upcoming.data as NonNullable<WeeklyReview["jobs"]>["upcoming"] };
    })(),
  ]);

  return { week, study, money, habits, todos, notes, jobs };
}
