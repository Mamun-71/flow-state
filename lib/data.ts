import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { TZ, addDays, dayOf, dayStart, secondsOnDay, splitByDay, todayStr, weekStart } from "@/lib/dates";
import { sessionSeconds } from "@/lib/time";
import type { AdminUserRow, Category, Profile, Subcategory, Task, TaskStatus, TimeSession } from "@/lib/database.types";

export type CategoryWithSubs = Category & { subcategories: Subcategory[] };

export type TaskView = Task & {
  category: { id: string; name: string; color: string | null } | null;
  subcategory: { id: string; name: string } | null;
  /** Seconds from finished sessions. */
  trackedSeconds: number;
  /** Start of the running session, if this task's timer is running. */
  runningSince: string | null;
  sessions: TimeSession[];
};

export type RunningTimer = {
  sessionId: string;
  startedAt: string;
  task: { id: string; title: string; estimated_minutes: number; categoryColor: string | null };
  /** Seconds from the task's earlier, finished sessions. */
  previousSeconds: number;
  /** Seconds from this task's finished sessions on `todayDate` (the timer bar shows today only). */
  todaySeconds: number;
  todayDate: string;
};

const TASK_SELECT = "*, category:categories(id, name, color), subcategory:subcategories(id, name)";

export async function getCategories(): Promise<CategoryWithSubs[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("*, subcategories(*)")
    .order("name")
    .order("name", { referencedTable: "subcategories" });
  if (error) throw error;
  return data as CategoryWithSubs[];
}

export async function getCategoryUsage(): Promise<{ categories: Record<string, number>; subcategories: Record<string, number> }> {
  const supabase = await createClient();
  // Every task ever: read in pages, past the 1000-row limit of one request.
  const data = await readAll<{ category_id: string; subcategory_id: string | null }>((from, to) =>
    supabase.from("tasks").select("category_id, subcategory_id").order("id").range(from, to),
  );
  const categories: Record<string, number> = {};
  const subcategories: Record<string, number> = {};
  for (const t of data) {
    categories[t.category_id] = (categories[t.category_id] ?? 0) + 1;
    if (t.subcategory_id) subcategories[t.subcategory_id] = (subcategories[t.subcategory_id] ?? 0) + 1;
  }
  return { categories, subcategories };
}

/** The running timer plus the server's clock, so the browser can correct for a wrong local clock. */
/**
 * Finished time only (the running session is added live in the browser, from the one
 * shared clock, so every total ticks together and none needs a reload).
 */
export type TimeTotals = {
  /** The day and week these were worked out for. */
  day: string;
  weekStart: string;
  today: number;
  week: number;
  all: number;
  /** Days with at least a minute tracked, and the first such day. */
  activeDays: number;
  since: string | null;
};

async function getTimeTotals(today: string): Promise<TimeTotals> {
  const supabase = await createClient();
  const week = weekStart(today);
  const empty: TimeTotals = { day: today, weekStart: week, today: 0, week: 0, all: 0, activeDays: 0, since: null };
  // Added up in the database (014_speed.sql): five numbers instead of every session.
  const rpc = await supabase.rpc("study_totals", { p_today: today, p_week_start: week, p_tz: TZ });
  if (!rpc.error) {
    const r = rpc.data?.[0];
    if (!r) return empty;
    return { day: today, weekStart: week, today: r.today_seconds, week: r.week_seconds, all: r.all_seconds, activeDays: r.active_days, since: r.first_day };
  }
  // Until that step is run: read the sessions and add them up here.
  let rows: { started_at: string; ended_at: string | null }[];
  try {
    rows = await readAll<{ started_at: string; ended_at: string | null }>((from, to) =>
      supabase.from("time_sessions").select("started_at, ended_at").not("ended_at", "is", null).order("started_at").range(from, to),
    );
  } catch {
    return empty;
  }
  const perDay = new Map<string, number>();
  let all = 0;
  for (const s of rows) {
    all += sessionSeconds(s.started_at, s.ended_at);
    for (const part of splitByDay(new Date(s.started_at), new Date(s.ended_at!))) {
      perDay.set(part.day, (perDay.get(part.day) ?? 0) + part.seconds);
    }
  }
  let weekTotal = 0;
  for (const [day, seconds] of perDay) if (day >= week && day <= today) weekTotal += seconds;
  return {
    day: today,
    weekStart: week,
    today: perDay.get(today) ?? 0,
    week: weekTotal,
    all,
    activeDays: [...perDay.values()].filter((s) => s >= 60).length,
    since: rows[0] ? dayOf(rows[0].started_at) : null,
  };
}

export async function getTimerState(): Promise<{ running: RunningTimer | null; serverNow: number; totals: TimeTotals }> {
  const [running, totals] = await Promise.all([getRunningTimer(), getTimeTotals(todayStr())]);
  return { running, serverNow: Date.now(), totals };
}

export async function getRunningTimer(): Promise<RunningTimer | null> {
  const supabase = await createClient();
  const { data: running } = await supabase
    .from("time_sessions")
    .select("id, started_at, task:tasks(id, title, estimated_minutes, category:categories(color))")
    .is("ended_at", null)
    .maybeSingle();
  if (!running?.task) return null;

  const task = running.task as unknown as {
    id: string;
    title: string;
    estimated_minutes: number;
    category: { color: string | null } | null;
  };
  const { data: previous } = await supabase
    .from("time_sessions")
    .select("started_at, ended_at")
    .eq("task_id", task.id)
    .not("ended_at", "is", null);

  return {
    sessionId: running.id,
    startedAt: running.started_at,
    task: { id: task.id, title: task.title, estimated_minutes: task.estimated_minutes, categoryColor: task.category?.color ?? null },
    previousSeconds: (previous ?? []).reduce((sum, s) => sum + sessionSeconds(s.started_at, s.ended_at), 0),
    todaySeconds: secondsOnDay(previous ?? [], todayStr()),
    todayDate: todayStr(),
  };
}

import { readAll } from "@/lib/read-all";
export { readAll };

async function withSessions(tasks: Task[], preloaded?: TimeSession[]): Promise<TaskView[]> {
  if (tasks.length === 0) return [];
  let sessions = preloaded;
  if (!sessions) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("time_sessions")
      .select("*")
      .in("task_id", tasks.map((t) => t.id))
      .order("started_at", { ascending: false });
    if (error) throw error;
    sessions = data;
  }

  const byTask = new Map<string, TimeSession[]>();
  for (const s of sessions) {
    const list = byTask.get(s.task_id) ?? [];
    list.push(s);
    byTask.set(s.task_id, list);
  }

  return tasks.map((task) => {
    const list = byTask.get(task.id) ?? [];
    const running = list.find((s) => !s.ended_at);
    return {
      ...(task as TaskView),
      sessions: list,
      runningSince: running?.started_at ?? null,
      trackedSeconds: list
        .filter((s) => s.ended_at)
        .reduce((sum, s) => sum + sessionSeconds(s.started_at, s.ended_at), 0),
    };
  });
}

export type DayBoard = {
  tasks: TaskView[];
  /** Earlier days' tasks: unfinished ones, plus ones finished during this day (shown under Done). */
  carriedOver: TaskView[];
  /** Seconds tracked during this day (any task), running timer counted up to now. */
  trackedSeconds: number;
  /** Start of a running session overlapping this day, so the header can tick live. */
  runningSince: string | null;
  /** Seconds of the running session already counted in trackedSeconds. */
  runningCountedSeconds: number;
  /** Estimates of this day's tasks plus other days' tasks with time tracked during this day. */
  plannedMinutes: number;
};

export async function getDayBoard(date: string, includeCarriedOver: boolean): Promise<DayBoard> {
  const supabase = await createClient();
  const start = dayStart(date);
  const end = dayStart(addDays(date, 1));

  const [dayTasks, carried, daySessions] = await Promise.all([
    supabase.from("tasks").select(TASK_SELECT).eq("planned_date", date).order("sort_order").order("created_at"),
    includeCarriedOver
      ? supabase
          .from("tasks")
          .select(TASK_SELECT)
          .lt("planned_date", date)
          .or(`status.neq.done,completed_at.gte.${start.toISOString()}`)
          .order("planned_date")
          .order("sort_order")
      : Promise.resolve({ data: [] as Task[], error: null }),
    supabase
      .from("time_sessions")
      .select("task_id, started_at, ended_at")
      .lt("started_at", end.toISOString())
      .or(`ended_at.is.null,ended_at.gt.${start.toISOString()}`),
  ]);
  if (dayTasks.error) throw dayTasks.error;
  if (carried.error) throw carried.error;
  if (daySessions.error) throw daySessions.error;

  const now = new Date();
  let trackedSeconds = 0;
  let runningSince: string | null = null;
  let runningCountedSeconds = 0;
  for (const s of daySessions.data) {
    const sEnd = s.ended_at ? new Date(s.ended_at) : now;
    const seconds = splitByDay(new Date(s.started_at), sEnd, start, end).reduce((a, p) => a + p.seconds, 0);
    trackedSeconds += seconds;
    if (!s.ended_at && now < end) {
      runningSince = s.started_at;
      runningCountedSeconds = seconds;
    }
  }

  // Other days' tasks worked on during this day count toward Planned too.
  const dayTaskIds = new Set(dayTasks.data.map((t) => t.id));
  const otherIds = [...new Set(daySessions.data.map((s) => s.task_id))].filter((id) => !dayTaskIds.has(id));
  let otherPlannedMinutes = 0;
  if (otherIds.length > 0) {
    const { data, error } = await supabase.from("tasks").select("estimated_minutes").in("id", otherIds);
    if (error) throw error;
    otherPlannedMinutes = data.reduce((sum, t) => sum + t.estimated_minutes, 0);
  }

  const [tasks, carriedOver] = await Promise.all([
    withSessions(dayTasks.data as Task[]),
    withSessions((carried.data ?? []) as Task[]),
  ]);

  return {
    tasks,
    carriedOver,
    trackedSeconds,
    runningSince,
    runningCountedSeconds,
    plannedMinutes: tasks.reduce((sum, t) => sum + t.estimated_minutes, 0) + otherPlannedMinutes,
  };
}

/** The signed-in user's profile, read once per request however many places ask for it. */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  return data;
});

/** Super admin only (enforced in the database function). */
export async function getAdminUsers(): Promise<AdminUserRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_user_overview");
  if (error) throw error;
  return data ?? [];
}

/** Every task with its sessions, most recently planned first (the Tasks page groups them). */
export async function getAllTasks(): Promise<TaskView[]> {
  const supabase = await createClient();
  const [tasks, sessions] = await Promise.all([
    readAll<Task>((from, to) =>
      supabase
        .from("tasks")
        .select(TASK_SELECT)
        .order("planned_date", { ascending: false })
        .order("created_at", { ascending: false })
        .range(from, to)
        .overrideTypes<Task[], { merge: false }>(),
    ),
    readAll<TimeSession>((from, to) =>
      supabase.from("time_sessions").select("*").order("started_at", { ascending: false }).range(from, to),
    ),
  ]);
  return withSessions(tasks, sessions);
}


export const TASKS_PAGE_SIZE = 25;

export type TaskPage = {
  tasks: TaskView[];
  page: number;
  pageCount: number;
  /** Tasks matching the status filter and search. */
  matching: number;
  /** Across all tasks (ignores the filter and search). */
  overview: { total: number; todo: number; in_progress: number; done: number; estimateMinutes: number };
};

/**
 * One page of tasks for the Tasks page, most recently active first, with only that
 * page's sessions. Filtering and search happen in the database, so the page stays fast
 * however many tasks there are.
 */
export async function getTaskPage({ page, status, q }: { page: number; status: TaskStatus | null; q: string }): Promise<TaskPage> {
  const supabase = await createClient();
  const from = (Math.max(1, page) - 1) * TASKS_PAGE_SIZE;

  let query = supabase
    .from("tasks")
    .select(TASK_SELECT, { count: "exact" })
    .order("updated_at", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, from + TASKS_PAGE_SIZE - 1);
  if (status) query = query.eq("status", status);
  // Treat % and _ in the search as plain characters, not wildcards.
  if (q) query = query.ilike("title", `%${q.replace(/[\\%_]/g, (c) => "\\" + c)}%`);

  const [pageResult, all] = await Promise.all([
    query.overrideTypes<Task[], { merge: false }>(),
    readAll<{ status: TaskStatus; estimated_minutes: number }>((a, b) =>
      supabase.from("tasks").select("status, estimated_minutes").order("id").range(a, b),
    ),
  ]);
  if (pageResult.error) throw pageResult.error;

  const overview = { total: all.length, todo: 0, in_progress: 0, done: 0, estimateMinutes: 0 };
  for (const t of all) {
    overview[t.status] += 1;
    overview.estimateMinutes += t.estimated_minutes;
  }
  const matching = pageResult.count ?? 0;
  return {
    tasks: await withSessions(pageResult.data ?? []),
    page: Math.max(1, page),
    pageCount: Math.max(1, Math.ceil(matching / TASKS_PAGE_SIZE)),
    matching,
    overview,
  };
}

/** The daily study goal in minutes (null = none); ready is false until 012_study_goal.sql is run. */
export async function getStudyGoal(): Promise<{ ready: boolean; minutes: number | null }> {
  // The profile row (already read for the layout) has the column once 012 is run.
  const profile = await getCurrentProfile();
  if (!profile || !("study_goal_minutes" in profile)) return { ready: false, minutes: null };
  return { ready: true, minutes: profile.study_goal_minutes ?? null };
}
