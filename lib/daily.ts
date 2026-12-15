import "server-only";
import { createClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/read-all";
import { addDays, dayOf, dayStart } from "@/lib/dates";
import { getHabitsOverview, type HabitView } from "@/lib/habits";
import { isScheduled } from "@/lib/habit-rules";
import { getUpcomingExams, type UpcomingExam } from "@/lib/jobs";
import { getMoney, getMonthMoney, type AccountView, type MonthMoney } from "@/lib/money";
import { missingTable } from "@/lib/modules-data";
import { shiftMonth } from "@/lib/money-rules";
import { studyDay, type StudyDay, type StudyDaySession } from "@/lib/study-day";
import type { MoneyCategory, MoneyEntry, MoneyRecurring, Note, Todo } from "@/lib/database.types";

export type DailyReview = {
  today: string;
  study: StudyDay;
  /** Null when Money isn't set up. */
  money: {
    accounts: AccountView[];
    categories: MoneyCategory[];
    recurring: MoneyRecurring[] | null;
    entries: MoneyEntry[];
    spent: number;
    income: number;
    /** Last month in short, during the first week of a month. */
    lastMonth: MonthMoney | null;
  } | null;
  /** Null when Habits isn't set up. */
  habits: { today: HabitView[]; yesterdayUnmarked: HabitView[] } | null;
  /** Null when To-Do isn't set up. Open ones due today or earlier, and ones done today. */
  todos: Todo[] | null;
  /** Null when Notes isn't set up. */
  note: { note: Note | null; emotionReady: boolean; allEmotions: boolean } | null;
  exams: UpcomingExam[];
};

/** Everything for one day, from every module, read at once. A module that isn't set up is left out. */
export async function getDailyReview(today: string): Promise<DailyReview> {
  const supabase = await createClient();
  const start = dayStart(today);
  const end = dayStart(addDays(today, 1));
  const yesterday = addDays(today, -1);
  const lastMonth = Number(today.slice(8)) <= 7 ? shiftMonth(today.slice(0, 7), -1) : null;

  const [sessions, money, monthMoney, habits, todos, note, emotionProbe, postNoProbe, exams] = await Promise.all([
    readAll<StudyDaySession>((a, b) =>
      supabase
        .from("time_sessions")
        .select("started_at, ended_at, task:tasks(id, title, category:categories(name, color), subcategory:subcategories(name))")
        .lt("started_at", end.toISOString())
        .or(`ended_at.is.null,ended_at.gt.${start.toISOString()}`)
        .order("started_at")
        .range(a, b)
        .overrideTypes<StudyDaySession[], { merge: false }>(),
    ),
    getMoney(today.slice(0, 7), today).catch(() => ({ ready: false as const })),
    lastMonth ? getMonthMoney(lastMonth).catch(() => null) : Promise.resolve(null),
    getHabitsOverview(today).catch(() => null),
    // Open to-dos due today or before, and the ones finished today.
    supabase
      .from("todos")
      .select("*")
      .or(`and(completed_at.is.null,due_date.lte.${today}),completed_at.gte.${start.toISOString()}`)
      .order("priority", { ascending: false })
      .order("due_date")
      .limit(200),
    supabase.from("notes").select("*").eq("day", today).order("updated_at", { ascending: false }).limit(1),
    supabase.from("notes").select("emotion").limit(1),
    supabase.from("job_applications").select("post_no").limit(1),
    getUpcomingExams(today, 4).catch(() => []),
  ]);

  const emotionReady = !emotionProbe.error;
  return {
    today,
    study: studyDay(today, start, end, sessions),
    money: money.ready
      ? {
          accounts: money.accounts,
          categories: money.categories,
          recurring: money.recurring,
          entries: money.entries.filter((e) => e.day === today),
          spent: money.spentToday,
          income: money.entries.filter((e) => e.day === today && e.kind === "income").reduce((a, e) => a + e.amount_poisha, 0),
          lastMonth: monthMoney,
        }
      : null,
    habits: habits?.ready
      ? {
          today: habits.active.filter((h) => isScheduled(h.days, today)),
          yesterdayUnmarked: habits.active.filter((h) => isScheduled(h.days, yesterday) && dayOf(h.created_at) <= yesterday && !h.logs[yesterday]),
        }
      : null,
    todos: missingTable(todos.error) || todos.error ? null : todos.data,
    note: missingTable(note.error) || note.error ? null : { note: note.data[0] ?? null, emotionReady, allEmotions: emotionReady && !postNoProbe.error },
    exams,
  };
}
