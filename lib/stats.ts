import "server-only";
import { createClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/data";
import { addDays, dayOf, dayStart, diffDays, periodRange, splitByDay, todayStr, type Period } from "@/lib/dates";

export type BreakdownRow = {
  id: string;
  name: string;
  color: string | null;
  seconds: number;
  share: number;
  subcategories: { id: string; name: string; seconds: number; share: number }[];
};

export type Stats = {
  period: Period;
  /** One calendar year (this one by default), every day Jan 1 to Dec 31 with the seconds studied. */
  year: { year: number; days: { day: string; seconds: number }[] };
  startDate: string;
  endDate: string;
  totalSeconds: number;
  previousSeconds: number;
  changeRatio: number | null;
  dailyAverageSeconds: number;
  breakdown: BreakdownRow[];
  /** Every day of the period with the seconds studied (for the consistency heatmap). */
  days: { day: string; seconds: number }[];
  activeDays: number;
  best: { day: string; seconds: number } | null;
};

/** A day counts as a study day from 15 minutes. */
const STUDY_DAY_SECONDS = 15 * 60;

type SessionRow = {
  started_at: string;
  ended_at: string | null;
  task: { id: string; category_id: string; subcategory_id: string | null } | null;
};

/** Statistics for the last `period` days (all time when 0), with the calendar for `year` (default: this year). */
export async function getStats(period: Period, year?: number): Promise<Stats> {
  const supabase = await createClient();
  const today = todayStr();
  const allTime = period === 0;
  // For a period: sessions overlapping [previous period start, end). For all time: every
  // session, and the first one tells where "all time" starts (no separate lookup).
  const fixedRange = allTime ? null : periodRange(period, today);
  const fixedPrevStart = fixedRange ? dayStart(addDays(fixedRange.startDate, -period)) : null;

  const [sessions, categoriesRes] = await Promise.all([
    // A running session counts up to now. Read in pages: more than 1000 rows is normal here.
    readAll<SessionRow>((from, to) => {
      let q = supabase.from("time_sessions").select("started_at, ended_at, task:tasks(id, category_id, subcategory_id)");
      if (fixedRange && fixedPrevStart) q = q.lt("started_at", fixedRange.end.toISOString()).or(`ended_at.is.null,ended_at.gt.${fixedPrevStart.toISOString()}`);
      return q.order("started_at").range(from, to).overrideTypes<SessionRow[], { merge: false }>();
    }),
    supabase.from("categories").select("id, name, color, subcategories(id, name)"),
  ]);
  const span = allTime ? (sessions[0] ? Math.max(1, diffDays(today, dayOf(sessions[0].started_at)) + 1) : 1) : period;
  const range = fixedRange ?? periodRange(span, today);
  // All time has no "period before" to compare with.
  const prevStart = fixedPrevStart ?? range.start;
  if (categoriesRes.error) throw categoriesRes.error;
  const categories = categoriesRes.data ?? [];
  const now = new Date();

  // ── Tracked time per day, category and subcategory ────────
  const perDay = new Map<string, number>();
  const perCategory = new Map<string, number>();
  const perSubcategory = new Map<string, number>(); // key: `${categoryId}:${subId | "none"}`
  let totalSeconds = 0;
  let previousSeconds = 0;

  for (const s of sessions) {
    const end = s.ended_at ? new Date(s.ended_at) : now;
    const start = new Date(s.started_at);
    for (const part of splitByDay(start, end, range.start, range.end)) {
      perDay.set(part.day, (perDay.get(part.day) ?? 0) + part.seconds);
      totalSeconds += part.seconds;
      if (s.task) {
        perCategory.set(s.task.category_id, (perCategory.get(s.task.category_id) ?? 0) + part.seconds);
        const subKey = `${s.task.category_id}:${s.task.subcategory_id ?? "none"}`;
        perSubcategory.set(subKey, (perSubcategory.get(subKey) ?? 0) + part.seconds);
      }
    }
    for (const part of splitByDay(start, end, prevStart, range.start)) previousSeconds += part.seconds;
  }

  // ── Breakdown by category / subcategory ───────────────────
  const breakdown: BreakdownRow[] = categories
    .map((c) => {
      const seconds = perCategory.get(c.id) ?? 0;
      const subs = [
        ...(c.subcategories ?? []).map((s) => ({ id: s.id, name: s.name, seconds: perSubcategory.get(`${c.id}:${s.id}`) ?? 0 })),
        { id: `${c.id}:none`, name: "No subcategory", seconds: perSubcategory.get(`${c.id}:none`) ?? 0 },
      ]
        .filter((s) => s.seconds > 0)
        .sort((a, b) => b.seconds - a.seconds)
        .map((s) => ({ ...s, share: seconds ? s.seconds / seconds : 0 }));
      return { id: c.id, name: c.name, color: c.color, seconds, share: totalSeconds ? seconds / totalSeconds : 0, subcategories: subs };
    })
    .filter((c) => c.seconds > 0)
    .sort((a, b) => b.seconds - a.seconds);

  // ── Every day of the period, and the best one ─────────────
  const days: { day: string; seconds: number }[] = [];
  for (let day = range.startDate; day <= range.endDate; day = addDays(day, 1)) {
    days.push({ day, seconds: Math.round(perDay.get(day) ?? 0) });
  }
  const best = days.reduce<{ day: string; seconds: number } | null>((b, d) => (d.seconds > (b?.seconds ?? 0) ? d : b), null);

  // ── The calendar year (the current one unless another is picked), day by day ──
  const thisYear = Number(today.slice(0, 4));
  const yearNo = year ?? thisYear;
  const yearStart = `${yearNo}-01-01`;
  const nextYearStart = `${yearNo + 1}-01-01`;
  // All time already has every session; so does a period reaching back to Jan 1 of this year.
  // A year still to come has nothing to read.
  const yearPerDay =
    period === 0 || (yearNo === thisYear && range.startDate <= yearStart)
      ? perDay
      : yearNo > thisYear
        ? new Map<string, number>()
        : await secondsPerDay(supabase, yearStart, yearNo === thisYear ? range.end : dayStart(nextYearStart), now);
  const yearDays: { day: string; seconds: number }[] = [];
  for (let day = yearStart; day <= `${yearNo}-12-31`; day = addDays(day, 1)) {
    yearDays.push({ day, seconds: Math.round(yearPerDay.get(day) ?? 0) });
  }

  return {
    period,
    year: { year: yearNo, days: yearDays },
    startDate: range.startDate,
    endDate: range.endDate,
    totalSeconds,
    previousSeconds,
    changeRatio: previousSeconds > 0 ? (totalSeconds - previousSeconds) / previousSeconds : null,
    dailyAverageSeconds: totalSeconds / span,
    breakdown,
    days,
    activeDays: days.filter((d) => d.seconds >= STUDY_DAY_SECONDS).length,
    best,
  };
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Seconds studied on each local day from `fromDay` up to `end`. */
async function secondsPerDay(supabase: Supabase, fromDay: string, end: Date, now: Date): Promise<Map<string, number>> {
  const start = dayStart(fromDay);
  const rows = await readAll<{ started_at: string; ended_at: string | null }>((a, b) =>
    supabase
      .from("time_sessions")
      .select("started_at, ended_at")
      .lt("started_at", end.toISOString())
      .or(`ended_at.is.null,ended_at.gt.${start.toISOString()}`)
      .order("started_at")
      .range(a, b),
  );
  const perDay = new Map<string, number>();
  for (const s of rows) {
    for (const part of splitByDay(new Date(s.started_at), s.ended_at ? new Date(s.ended_at) : now, start, end)) {
      perDay.set(part.day, (perDay.get(part.day) ?? 0) + part.seconds);
    }
  }
  return perDay;
}
