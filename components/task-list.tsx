"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { startTransition, useEffect, useEffectEvent, useOptimistic, useRef, useState, useTransition } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  MoreHorizontalIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";
import { changeTaskStatus, deleteTask } from "@/actions/tasks";
import { useLiveTotals, useTimer } from "@/components/timer-provider";
import { useTimerActions } from "@/hooks/use-timer-actions";
import { useElapsed } from "@/hooks/use-elapsed";
import { TaskDialog } from "@/components/task-dialog";
import { ActualIcon, EstimateIcon } from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { CategoryWithSubs, TaskPage, TaskView } from "@/lib/data";
import type { TaskStatus } from "@/lib/database.types";
import { dayOf, formatDayLabel, secondsToday } from "@/lib/dates";
import { formatMinutes, formatMinutesLong } from "@/lib/time";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";

const STATUS: Record<TaskStatus, { label: string; dot: string; pill: string }> = {
  todo: { label: "To Do", dot: "bg-status-todo", pill: "bg-status-todo/12 text-foreground" },
  in_progress: { label: "In Progress", dot: "bg-status-progress", pill: "bg-status-progress/12 text-primary" },
  done: { label: "Done", dot: "bg-status-done", pill: "bg-status-done/14 text-status-done" },
};
const STATUS_ORDER: TaskStatus[] = ["todo", "in_progress", "done"];
type Filter = "all" | TaskStatus;

type Patch = { id: string; patch: Partial<TaskView> };

// ── Grouping ────────────────────────────────────────────────────

/** The most recent day a task was touched: planned for, or worked on. */
function lastActive(task: TaskView): string {
  const lastSession = task.sessions[0]?.started_at; // sessions are newest first
  const worked = lastSession ? dayOf(lastSession) : "";
  return worked > task.planned_date ? worked : task.planned_date;
}

type Rollup = { total: number; todo: number; in_progress: number; done: number; actualSeconds: number; estimateMinutes: number; last: string };

function rollup(tasks: TaskView[], frozen: Record<string, number>): Rollup {
  const r: Rollup = { total: 0, todo: 0, in_progress: 0, done: 0, actualSeconds: 0, estimateMinutes: 0, last: "" };
  for (const t of tasks) {
    r.total += 1;
    r[t.status] += 1;
    r.actualSeconds += t.trackedSeconds + (frozen[t.id] ?? 0);
    r.estimateMinutes += t.estimated_minutes;
    const last = lastActive(t);
    if (last > r.last) r.last = last;
  }
  return r;
}

type SubGroup = { id: string; name: string; tasks: TaskView[]; stats: Rollup };
type CategoryGroup = { id: string; name: string; color: string | null; subs: SubGroup[]; stats: Rollup };

function byRecent(a: TaskView, b: TaskView) {
  return lastActive(b).localeCompare(lastActive(a)) || b.created_at.localeCompare(a.created_at);
}

function groupTasks(tasks: TaskView[], frozen: Record<string, number>): CategoryGroup[] {
  const cats = new Map<string, { id: string; name: string; color: string | null; subs: Map<string, { name: string; tasks: TaskView[] }> }>();
  for (const t of tasks) {
    const catId = t.category?.id ?? t.category_id;
    const cat = cats.get(catId) ?? { id: catId, name: t.category?.name ?? "Uncategorized", color: t.category?.color ?? null, subs: new Map() };
    const subId = t.subcategory?.id ?? "none";
    const sub = cat.subs.get(subId) ?? { name: t.subcategory?.name ?? "General", tasks: [] };
    sub.tasks.push(t);
    cat.subs.set(subId, sub);
    cats.set(catId, cat);
  }
  return [...cats.values()]
    .map((c) => {
      const subs = [...c.subs.entries()]
        .map(([id, s]) => {
          const sorted = [...s.tasks].sort(byRecent);
          return { id, name: s.name, tasks: sorted, stats: rollup(sorted, frozen) };
        })
        .sort((a, b) => b.stats.last.localeCompare(a.stats.last));
      return { id: c.id, name: c.name, color: c.color, subs, stats: rollup(subs.flatMap((s) => s.tasks), frozen) };
    })
    .sort((a, b) => b.stats.last.localeCompare(a.stats.last));
}

// ── List ────────────────────────────────────────────────────────

/**
 * One page of tasks, grouped by category, then subcategory; most recently active first.
 * Each group header shows its progress: status counts and actual vs estimated time.
 * The status filter, search and page live in the URL, so the database does the work.
 */
export function TaskList({
  data,
  status,
  q: serverQuery,
  categories,
  today,
}: {
  data: TaskPage;
  status: TaskStatus | null;
  q: string;
  categories: CategoryWithSubs[];
  today: string;
}) {
  const serverTasks = data.tasks;
  const [tasks, patch] = useOptimistic(serverTasks, (list, { id, patch }: Patch) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [editId, setEditId] = useState<string | null>(null);
  const [query, setQuery] = useState(serverQuery);
  // Back / Forward can change the search in the URL: show it, unless you have typed since.
  const [syncedQuery, setSyncedQuery] = useState(serverQuery);
  if (syncedQuery !== serverQuery) {
    setSyncedQuery(serverQuery);
    if (query.trim() === syncedQuery) setQuery(serverQuery);
  }
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const { running, frozen, optimisticStop } = useTimer();
  const { all: actualSeconds } = useLiveTotals();
  const timer = useTimerActions();
  const router = useRouter();
  const pathname = usePathname();
  const [loading, startLoading] = useTransition();
  const filter: Filter = status ?? "all";

  /** Go to a page of results; changing the filter or search starts again at page 1. */
  const go = (next: { status?: Filter; q?: string; page?: number }, replace = false) => {
    const params = new URLSearchParams();
    const s = next.status ?? filter;
    const text = (next.q ?? serverQuery).trim();
    const page = next.page ?? 1;
    if (s !== "all") params.set("status", s);
    if (text) params.set("q", text);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    const url = qs ? `${pathname}?${qs}` : pathname;
    startLoading(() => (replace ? router.replace(url, { scroll: false }) : router.push(url, { scroll: next.page !== undefined })));
  };

  // Search as you type, once typing pauses.
  const onSearch = useEffectEvent((text: string) => {
    if (text.trim() !== serverQuery) go({ q: text }, true);
  });
  useEffect(() => {
    const id = setTimeout(() => onSearch(query), 300);
    return () => clearTimeout(id);
  }, [query]);

  const visible = tasks.filter((t) => !hidden.has(t.id));
  const overall: Rollup = { ...data.overview, actualSeconds, last: "" };
  const q = query.trim();
  const groups = groupTasks(visible, frozen);

  const unhide = (id: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });

  // Delete with Undo: hide now, delete after the toast has had its chance.
  const pendingDeletes = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  function scheduleDelete(task: TaskView) {
    setHidden((prev) => new Set(prev).add(task.id));
    const commit = () => {
      pendingDeletes.current.delete(task.id);
      startTransition(async () => {
        if (running?.task.id === task.id) optimisticStop();
        const res = await safe(deleteTask(task.id));
        if (!res.ok) {
          toast.error(res.error);
          unhide(task.id);
        }
      });
    };
    pendingDeletes.current.set(task.id, setTimeout(commit, 5000));
    toast(`Deleted “${task.title}”`, {
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () => {
          clearTimeout(pendingDeletes.current.get(task.id));
          pendingDeletes.current.delete(task.id);
          unhide(task.id);
        },
      },
    });
  }
  useEffect(() => {
    const pending = pendingDeletes.current;
    return () => {
      for (const [id, handle] of pending) {
        clearTimeout(handle);
        void safe(deleteTask(id));
      }
      pending.clear();
    };
  }, []);

  const rowActions: RowActions = {
    start: (task) =>
      timer.play(
        {
          id: task.id,
          title: task.title,
          estimated_minutes: task.estimated_minutes,
          categoryColor: task.category?.color ?? null,
          previousSeconds: task.trackedSeconds,
          todaySeconds: secondsToday(task.sessions),
        },
        () => patch({ id: task.id, patch: { status: "in_progress", completed_at: null } }),
      ),
    pause: () => timer.pause(),
    setStatus: (task, status) => {
      if (status === task.status) return;
      if (status === "done") {
        timer.complete(task, () => patch({ id: task.id, patch: { status: "done", completed_at: new Date().toISOString() } }));
        return;
      }
      startTransition(async () => {
        if (status === "todo" && running?.task.id === task.id) optimisticStop();
        patch({ id: task.id, patch: { status, completed_at: null } });
        const res = await safe(changeTaskStatus(task.id, status));
        if (!res.ok) toast.error(res.error);
        else toast.success(`“${task.title}” → ${STATUS[status].label}`);
      });
    },
    edit: (task) => setEditId(task.id),
    remove: scheduleDelete,
  };

  const toggle = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allCollapsed = groups.length > 0 && groups.every((g) => collapsed.has(g.id));
  const editTask = editId ? visible.find((t) => t.id === editId) : undefined;

  if (data.overview.total === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed px-6 py-16 text-center">
        <p className="text-sm text-muted-foreground">No tasks yet. Plan one on the Today page.</p>
        <Link href="/" className={cn(buttonVariants(), "h-10 px-4")}>
          Go to Today
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      {/* The ledger: where all the work stands */}
      <section aria-label="Overview" className="grid grid-cols-3 overflow-hidden rounded-3xl border bg-card lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <div className="col-span-3 flex flex-col p-5 md:p-6 lg:col-span-1">
          <p className="text-sm text-muted-foreground">Tasks</p>
          <p className="mt-2 font-heading text-5xl leading-none font-semibold tracking-[-0.04em] tabular-nums">{overall.total}</p>
          <StatusBar stats={overall} className="mt-5 h-2" />
          <p className="mt-2">
            <Counts stats={overall} labelled />
          </p>
        </div>
        <Metric
          label="Done"
          value={String(overall.done)}
          hint={overall.total ? `${Math.round((overall.done / overall.total) * 100)}% of all tasks` : undefined}
        />
        <Metric label="Actual time" value={formatMinutesLong(overall.actualSeconds / 60)} hint="Tracked on all tasks" className="border-l" />
        <Metric
          label="Estimated"
          value={formatMinutesLong(overall.estimateMinutes)}
          hint={estimateHint(overall.actualSeconds / 60, overall.estimateMinutes)}
          className="border-l"
        />
      </section>

      {/* Toolbar: filter, search, collapse */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div role="radiogroup" aria-label="Filter by status" className="flex flex-wrap gap-1 rounded-xl bg-muted p-1">
          {(["all", ...STATUS_ORDER] as Filter[]).map((f) => {
            const count = f === "all" ? overall.total : overall[f];
            const active = filter === f;
            return (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => f !== filter && go({ status: f })}
                className={cn(
                  "inline-flex h-8 items-center gap-2 rounded-lg px-3 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                  active && "bg-background font-medium text-foreground shadow-xs",
                )}
              >
                {f !== "all" && <span className={cn("size-2 rounded-full", STATUS[f].dot)} aria-hidden="true" />}
                {f === "all" ? "All" : STATUS[f].label}
                <span className="text-xs tabular-nums opacity-70">{count}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 md:ml-auto">
          <label className="relative flex-1 md:w-64 md:flex-none">
            <span className="sr-only">Search tasks</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tasks" className="h-10 rounded-xl pr-8 pl-9" />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <XIcon className="size-4" />
              </button>
            )}
          </label>
          <Button
            variant="outline"
            className="h-10 rounded-xl"
            onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(groups.map((g) => g.id)))}
          >
            {allCollapsed ? <ChevronsUpDownIcon /> : <ChevronsDownUpIcon />}
            <span className="hidden sm:inline">{allCollapsed ? "Expand all" : "Collapse all"}</span>
          </Button>
        </div>
      </div>

      <div aria-busy={loading} className={cn("grid gap-6 transition-opacity [&>*]:min-w-0", loading && "pointer-events-none opacity-60")}>
        {groups.length === 0 ? (
          <p className="rounded-3xl border border-dashed px-6 py-12 text-center text-sm text-muted-foreground">
            {data.page > 1 && data.matching > 0 ? "Nothing on this page." : <>No tasks match {q ? `“${q}”` : "this filter"}.</>}
          </p>
        ) : (
          groups.map((group) => (
            <CategorySection
              key={group.id}
              group={group}
              open={!collapsed.has(group.id)}
              onToggle={() => toggle(group.id)}
              today={today}
              actions={rowActions}
            />
          ))
        )}

        {data.pageCount > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-3">
            <Button variant="outline" className="h-10 rounded-xl" disabled={data.page <= 1} onClick={() => go({ page: data.page - 1 })}>
              <ChevronLeftIcon />
              Newer
            </Button>
            <p className="text-sm text-muted-foreground tabular-nums">
              Page {data.page} of {data.pageCount}
              <span className="hidden sm:inline"> · {data.matching} tasks</span>
            </p>
            <Button variant="outline" className="h-10 rounded-xl" disabled={data.page >= data.pageCount} onClick={() => go({ page: data.page + 1 })}>
              Older
              <ChevronRightIcon />
            </Button>
          </nav>
        )}
      </div>

      <TaskDialog
        task={editTask}
        defaultDate={today}
        categories={categories}
        open={Boolean(editTask)}
        onOpenChange={(open) => !open && setEditId(null)}
        onDelete={scheduleDelete}
      />
    </div>
  );
}

function Metric({ label, value, hint, className }: { label: string; value: string; hint?: string; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col border-t p-3 sm:p-5 md:p-6 lg:border-t-0 lg:border-l", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-lg font-semibold tracking-tight whitespace-nowrap tabular-nums sm:text-2xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Done / In Progress / To Do as one segmented bar: where the work stands, not one averaged %. */
function StatusBar({ stats, className }: { stats: Rollup; className?: string }) {
  if (!stats.total) return null;
  const segs = [
    { key: "done", n: stats.done, cls: "bg-status-done" },
    { key: "in_progress", n: stats.in_progress, cls: "bg-status-progress" },
    { key: "todo", n: stats.todo, cls: "bg-status-todo/35" },
  ].filter((s) => s.n > 0);
  return (
    <div
      className={cn("flex h-1.5 gap-0.5 overflow-hidden rounded-full", className)}
      role="img"
      aria-label={`${stats.done} done, ${stats.in_progress} in progress, ${stats.todo} to do`}
    >
      {segs.map((s) => (
        <span key={s.key} className={cn("h-full first:rounded-l-full last:rounded-r-full", s.cls)} style={{ flexGrow: s.n }} />
      ))}
    </div>
  );
}

/** Status counts with a dot each; `labelled` spells out the status names. */
function Counts({ stats, labelled }: { stats: Rollup; labelled?: boolean }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
      {STATUS_ORDER.filter((s) => stats[s] > 0).map((s) => (
        <span key={s} className="inline-flex items-center gap-1" title={STATUS[s].label}>
          <span className={cn("size-1.5 rounded-full", STATUS[s].dot)} aria-hidden="true" />
          {stats[s]}
          <span className={labelled ? undefined : "sr-only"}> {STATUS[s].label.toLowerCase()}</span>
        </span>
      ))}
    </span>
  );
}

function CategorySection({
  group,
  open,
  onToggle,
  today,
  actions,
}: {
  group: CategoryGroup;
  open: boolean;
  onToggle: () => void;
  today: string;
  actions: RowActions;
}) {
  const s = group.stats;
  const color = group.color ?? "var(--status-todo)";
  const timeRatio = s.estimateMinutes ? s.actualSeconds / 60 / s.estimateMinutes : 0;

  return (
    <section aria-label={group.name} className="min-w-0 overflow-hidden rounded-3xl border bg-card">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="relative grid w-full gap-3 px-4 py-4 text-left outline-none hover:bg-muted/30 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset md:px-5"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <ChevronDownIcon className={cn("size-4 shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")} />
          <h2 className="flex items-center gap-2 font-heading text-base font-semibold">
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
            {group.name}
          </h2>
          <span className="text-sm text-muted-foreground tabular-nums">
            {s.done}/{s.total} done
          </span>
          <Counts stats={s} />
          <span className="ml-auto flex items-center gap-3 text-sm tabular-nums">
            <span className="inline-flex items-center gap-1 font-medium" title="Actual time">
              <ActualIcon className="size-4 text-primary" />
              {formatMinutesLong(s.actualSeconds / 60)}
            </span>
            <span className={cn("inline-flex items-center gap-1 text-muted-foreground", timeRatio > 1 && "text-status-over")} title="Estimated time">
              <EstimateIcon className="size-4" />
              {formatMinutesLong(s.estimateMinutes)}
            </span>
          </span>
        </div>
        <StatusBar stats={s} />
      </button>

      {open && (
        <div className="grid gap-4 border-t px-2 pt-3 pb-3 md:px-3 [&>*]:min-w-0">
          {group.subs.map((sub) => (
            <div key={sub.id} className="grid min-w-0 gap-1.5">
              <div className="flex items-center gap-2 px-2 text-xs">
                <span className="min-w-0 truncate font-medium text-foreground/80">{sub.name}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {sub.stats.done}/{sub.stats.total}
                </span>
                <span className="h-px flex-1 bg-border" aria-hidden="true" />
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {formatMinutesLong(sub.stats.actualSeconds / 60)} / {formatMinutesLong(sub.stats.estimateMinutes)}
                </span>
              </div>
              <ul className="grid min-w-0 gap-1">
                {sub.tasks.map((task) => (
                  <TaskRow key={task.id} task={task} today={today} actions={actions} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ── Row ─────────────────────────────────────────────────────────

type RowActions = {
  start: (task: TaskView) => void;
  pause: () => void;
  setStatus: (task: TaskView, status: TaskStatus) => void;
  edit: (task: TaskView) => void;
  remove: (task: TaskView) => void;
};

function TaskRow({ task, today, actions }: { task: TaskView; today: string; actions: RowActions }) {
  const { running, frozen } = useTimer();
  const isRunning = running?.task.id === task.id;
  const done = task.status === "done";
  const closed = task.trackedSeconds + (frozen[task.id] ?? 0);

  return (
    <li
      className={cn(
        "group/row flex min-w-0 cursor-pointer items-center gap-2 rounded-2xl px-2 py-2 sm:gap-3 transition-colors hover:bg-muted/50 md:px-3",
        isRunning && "bg-primary/[0.06] ring-1 ring-primary/20",
      )}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button, a, [role=menuitem]")) return;
        actions.edit(task);
      }}
    >
      {done ? (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-status-done/15 text-status-done" aria-hidden="true">
          <CheckIcon className="size-4.5" strokeWidth={2.5} />
        </span>
      ) : (
        <Button
          size="icon"
          variant={isRunning ? "default" : "secondary"}
          className="size-9 shrink-0 rounded-full"
          onClick={() => (isRunning ? actions.pause() : actions.start(task))}
          aria-label={isRunning ? `Pause ${task.title}` : `Start ${task.title}`}
        >
          {isRunning ? <PauseIcon className="size-4" /> : <PlayIcon className="ml-0.5 size-4" />}
        </Button>
      )}

      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm font-medium", done && "text-muted-foreground line-through decoration-muted-foreground/40")}>
          {task.title}
        </p>
        <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
          <span>{formatDayLabel(task.planned_date, today)}</span>
          <span className="sm:hidden">
            · <TimeText closedSeconds={closed} running={isRunning ? running.startedAt : null} /> / {formatMinutes(task.estimated_minutes)}
          </span>
        </p>
      </div>

      <TimeCell task={task} closedSeconds={closed} runningSince={isRunning ? running.startedAt : null} />
      <StatusMenu task={task} onChange={(s) => actions.setStatus(task, s)} />

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="shrink-0 text-muted-foreground md:opacity-0 md:group-hover/row:opacity-100 md:group-focus-within/row:opacity-100 md:aria-expanded:opacity-100"
              aria-label={`More actions for ${task.title}`}
            />
          }
        >
          <MoreHorizontalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={() => actions.edit(task)}>
            <PencilIcon /> Edit task & time
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => actions.remove(task)}>
            <Trash2Icon /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

/** Actual vs estimated, with a thin bar. Only a running row ticks every second. */
function TimeCell({ task, closedSeconds, runningSince }: { task: TaskView; closedSeconds: number; runningSince: string | null }) {
  return runningSince ? (
    <LiveTimeCell task={task} closedSeconds={closedSeconds} runningSince={runningSince} />
  ) : (
    <TimeCellView seconds={closedSeconds} estimate={task.estimated_minutes} done={task.status === "done"} running={false} />
  );
}

function LiveTimeCell({ task, closedSeconds, runningSince }: { task: TaskView; closedSeconds: number; runningSince: string }) {
  const live = useElapsed(runningSince);
  return <TimeCellView seconds={closedSeconds + live} estimate={task.estimated_minutes} done={false} running />;
}

function TimeCellView({ seconds, estimate, done, running }: { seconds: number; estimate: number; done: boolean; running: boolean }) {
  const over = seconds / 60 > estimate;
  const ratio = estimate ? Math.min(1, seconds / 60 / estimate) : 0;
  return (
    <div className="hidden w-40 shrink-0 sm:block">
      <p className="flex items-baseline justify-end gap-1 text-xs tabular-nums">
        <span className={cn("font-semibold", over ? "text-status-over" : running ? "text-primary" : "text-foreground")}>
          {formatMinutes(seconds / 60)}
        </span>
        <span className="text-muted-foreground">/ {formatMinutes(estimate)}</span>
      </p>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div
          className={cn("h-full rounded-full transition-[width] duration-500", over ? "bg-status-over" : done ? "bg-status-done" : "bg-status-progress")}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
    </div>
  );
}

function TimeText({ closedSeconds, running }: { closedSeconds: number; running: string | null }) {
  return running ? <LiveTimeText closedSeconds={closedSeconds} running={running} /> : <>{formatMinutes(closedSeconds / 60)}</>;
}

function LiveTimeText({ closedSeconds, running }: { closedSeconds: number; running: string }) {
  const live = useElapsed(running);
  return <>{formatMinutes((closedSeconds + live) / 60)}</>;
}

/** The status as a pill; open it to change To Do / In Progress / Done right here. */
function StatusMenu({ task, onChange }: { task: TaskView; onChange: (status: TaskStatus) => void }) {
  const current = STATUS[task.status];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap outline-none transition-colors hover:brightness-110 focus-visible:ring-3 focus-visible:ring-ring/50",
              current.pill,
            )}
            aria-label={`Status: ${current.label}. Change status`}
          />
        }
      >
        <span className={cn("size-2 rounded-full", current.dot)} aria-hidden="true" />
        <span className="hidden md:inline">{current.label}</span>
        <ChevronDownIcon className="size-3.5 opacity-60" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {STATUS_ORDER.map((s) => (
          <DropdownMenuItem key={s} onClick={() => onChange(s)}>
            <span className={cn("size-2.5 rounded-full", STATUS[s].dot)} aria-hidden="true" />
            {STATUS[s].label}
            {s === task.status && <CheckIcon className="ml-auto" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** How actual time compares with the estimate, in words. */
function estimateHint(actualMinutes: number, estimateMinutes: number) {
  if (!estimateMinutes) return undefined;
  const pct = Math.round((actualMinutes / estimateMinutes) * 100);
  return pct <= 100 ? `${pct}% of it spent so far` : `Actual time is ${pct - 100}% over`;
}
