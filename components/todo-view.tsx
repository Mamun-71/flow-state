"use client";

import { startTransition, useOptimistic, useState, useTransition } from "react";
import { CalendarIcon, CheckIcon, FlagIcon, PlusIcon, Repeat2Icon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { clearCompletedTodos, createTodo, deleteTodo, setTodoDone, updateTodo } from "@/actions/todos";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TodoIcon } from "@/components/icons";
import { PRIORITIES, dueLabel, parseQuickAdd } from "@/lib/todo-rules";
import { addDays, dayOf, diffDays, formatDate, weekStart } from "@/lib/dates";
import type { Repeat, Todo } from "@/lib/database.types";
import { REPEATS, repeatLabel } from "@/lib/repeat-rules";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";

export type View = "today" | "upcoming" | "anytime" | "all" | "done";
type Change = { type: "toggle"; id: string; done: boolean } | { type: "remove"; id: string } | { type: "add"; todo: Todo };

const VIEWS: { id: View; label: string; hint: string }[] = [
  { id: "today", label: "Today", hint: "Due today, plus anything overdue" },
  { id: "upcoming", label: "Upcoming", hint: "Due in the next 7 days" },
  { id: "anytime", label: "Anytime", hint: "No due date" },
  { id: "all", label: "All open", hint: "Everything not done yet" },
  { id: "done", label: "Done", hint: "Finished to-dos" },
];

function byPriority(a: Todo, b: Todo) {
  return b.priority - a.priority || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.created_at.localeCompare(b.created_at);
}

export function TodoView({
  todos: serverTodos,
  today,
  initialView = "today",
  repeatReady = false,
}: {
  todos: Todo[];
  today: string;
  initialView?: View;
  /** Repeats need 009_repeats.sql. */
  repeatReady?: boolean;
}) {
  const [todos, change] = useOptimistic(serverTodos, (list, c: Change) => {
    if (c.type === "add") return [c.todo, ...list];
    if (c.type === "remove") return list.filter((t) => t.id !== c.id);
    return list.map((t) => (t.id === c.id ? { ...t, completed_at: c.done ? new Date().toISOString() : null } : t));
  });
  const [view, setView] = useState<View>(initialView);
  const [editing, setEditing] = useState<Todo | null>(null);

  const open = todos.filter((t) => !t.completed_at);
  const done = todos.filter((t) => t.completed_at).sort((a, b) => b.completed_at!.localeCompare(a.completed_at!));
  const overdue = open.filter((t) => t.due_date && t.due_date < today).sort(byPriority);
  const dueToday = open.filter((t) => t.due_date === today).sort(byPriority);
  const upcoming = open.filter((t) => t.due_date && t.due_date > today && diffDays(t.due_date, today) <= 7);
  const anytime = open.filter((t) => !t.due_date).sort(byPriority);
  const doneToday = done.filter((t) => dayOf(t.completed_at!) === today);
  const doneThisWeek = done.filter((t) => dayOf(t.completed_at!) >= weekStart(today)).length;

  // Today's progress: finished today vs. finished today + still due today (or overdue).
  const todayTotal = doneToday.length + dueToday.length + overdue.length;
  const todayRatio = todayTotal ? doneToday.length / todayTotal : 0;

  const counts: Record<View, number> = {
    today: overdue.length + dueToday.length,
    upcoming: upcoming.length,
    anytime: anytime.length,
    all: open.length,
    done: done.length,
  };

  function toggle(t: Todo) {
    const doneNow = !t.completed_at;
    startTransition(async () => {
      change({ type: "toggle", id: t.id, done: doneNow });
      const res = await safe(setTodoDone(t.id, doneNow));
      if (!res.ok) toast.error(res.error);
      else if (doneNow)
        toast.success(`Done: ${t.title}`, {
          description: res.data?.nextDue ? `Next one due ${dueLabel(res.data.nextDue, today).text.toLowerCase()}` : undefined,
          action: { label: "Undo", onClick: () => startTransition(async () => void (await safe(setTodoDone(t.id, false)))) },
        });
    });
  }

  function remove(t: Todo) {
    startTransition(async () => {
      change({ type: "remove", id: t.id });
      const res = await safe(deleteTodo(t.id));
      if (!res.ok) toast.error(res.error);
    });
  }

  function add(input: { title: string; due: string | null; priority: number; repeat: Repeat | null }) {
    const now = new Date().toISOString();
    startTransition(async () => {
      change({
        type: "add",
        todo: { id: `temp-${now}`, user_id: "", title: input.title, notes: null, priority: input.priority, due_date: input.due, repeat: input.repeat, completed_at: null, created_at: now, updated_at: now },
      });
      const res = await safe(createTodo({ title: input.title, priority: input.priority, dueDate: input.due, ...(input.repeat ? { repeat: input.repeat } : {}) }));
      if (!res.ok) toast.error(res.error);
    });
  }

  const rowProps = { today, onToggle: toggle, onEdit: setEditing, onRemove: remove };

  return (
    <div className="grid gap-6">
      {/* The ledger: today first */}
      <section aria-label="Overview" className="grid grid-cols-3 overflow-hidden rounded-3xl border bg-card lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <div className="col-span-3 flex flex-col p-5 md:p-6 lg:col-span-1">
          <p className="text-sm text-muted-foreground">Left for today</p>
          <p className="mt-2 font-heading text-5xl leading-none font-semibold tracking-[-0.04em] tabular-nums">
            {todayTotal === 0 ? "0" : todayTotal - doneToday.length}
          </p>
          {todayTotal > 0 && (
            <div
              className="mt-5 flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted"
              role="img"
              aria-label={`${doneToday.length} of ${todayTotal} done today`}
            >
              {doneToday.length > 0 && <span className="h-full rounded-full bg-status-done" style={{ flexGrow: doneToday.length }} />}
              {overdue.length > 0 && <span className="h-full rounded-full bg-destructive/70" style={{ flexGrow: overdue.length }} />}
              {dueToday.length > 0 && <span className="h-full rounded-full bg-muted-foreground/25" style={{ flexGrow: dueToday.length }} />}
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {todayTotal === 0
              ? "Nothing due today"
              : todayRatio === 1
                ? `All ${todayTotal} done. Nice work.`
                : `${doneToday.length} of ${todayTotal} done${overdue.length ? `, ${overdue.length} overdue` : ""}`}
          </p>
        </div>
        <Stat label="Open" value={open.length} hint={anytime.length ? `${anytime.length} with no date` : "All have a date"} />
        <Stat
          label="Overdue"
          value={overdue.length}
          tone={overdue.length ? "bad" : undefined}
          hint={overdue.length ? "Past their due date" : "Nothing late"}
          className="border-l"
        />
        <Stat
          label="Done this week"
          value={doneThisWeek}
          tone={doneThisWeek ? "good" : undefined}
          hint={`${doneToday.length} today`}
          className="border-l"
        />
      </section>

      <QuickAdd today={today} onAdd={add} repeats={repeatReady} defaultDue={view === "today" ? today : null} />

      <div className="grid gap-4 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-6">
        {/* Smart lists */}
        <nav aria-label="Lists" className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible [scrollbar-width:none]">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setView(v.id)}
              aria-current={view === v.id ? "page" : undefined}
              title={v.hint}
              className={cn(
                "flex h-10 shrink-0 items-center gap-2 rounded-xl px-3 text-sm text-muted-foreground transition-colors outline-none hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                view === v.id && "bg-primary/10 font-medium text-foreground",
              )}
            >
              {v.label}
              <span className={cn("ml-auto rounded-md px-1.5 text-xs tabular-nums", view === v.id ? "bg-primary text-primary-foreground" : "bg-muted")}>
                {counts[v.id]}
              </span>
            </button>
          ))}
        </nav>

        <div className="grid min-w-0 content-start gap-5">
          {view === "today" && (
            <>
              {overdue.length > 0 && <Group title="Overdue" tone="bad" todos={overdue} {...rowProps} />}
              <Group title="Due today" todos={dueToday} empty="Nothing due today. Add something above, or enjoy the space." {...rowProps} />
              {doneToday.length > 0 && <Group title="Finished today" todos={doneToday} {...rowProps} />}
            </>
          )}
          {view === "upcoming" &&
            (upcoming.length === 0 ? (
              <Empty text="Nothing due in the next 7 days." />
            ) : (
              Array.from({ length: 7 }, (_, i) => addDays(today, i + 1)).map((d) => {
                const list = upcoming.filter((t) => t.due_date === d).sort(byPriority);
                return list.length ? <Group key={d} title={dueLabel(d, today).text} sub={formatDate(d, "d MMM")} todos={list} {...rowProps} /> : null;
              })
            ))}
          {view === "anytime" && <Group title="No due date" todos={anytime} empty="Everything here has a date." {...rowProps} />}
          {view === "all" && <Group title="All open" todos={[...open].sort(byPriority)} empty="Nothing open. Well done." {...rowProps} />}
          {view === "done" && (
            <>
              <Group title="Done" todos={done.slice(0, 200)} empty="Finished to-dos show up here." {...rowProps} />
              {done.length > 0 && (
                <Button
                  variant="outline"
                  className="justify-self-start"
                  onClick={() =>
                    startTransition(async () => {
                      const res = await safe(clearCompletedTodos());
                      if (res.ok) toast.success("Cleared completed to-dos");
                      else toast.error(res.error);
                    })
                  }
                >
                  <Trash2Icon /> Clear all done
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      <TodoDialog todo={editing} today={today} repeatReady={repeatReady} onClose={() => setEditing(null)} onDelete={(t) => (remove(t), setEditing(null))} />
    </div>
  );
}

function Stat({ label, value, hint, tone, className }: { label: string; value: number; hint?: string; tone?: "good" | "bad"; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col border-t p-3 sm:p-5 md:p-6 lg:border-t-0 lg:border-l", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("mt-2 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl", tone === "bad" && "text-destructive", tone === "good" && "text-status-done")}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-2xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">{text}</p>;
}

function QuickAdd({
  today,
  onAdd,
  defaultDue,
  repeats,
}: {
  today: string;
  onAdd: (v: { title: string; due: string | null; priority: number; repeat: Repeat | null }) => void;
  defaultDue: string | null;
  repeats: boolean;
}) {
  const [text, setText] = useState("");
  const parsed = parseQuickAdd(text, today, { repeats });
  const due = parsed.due ?? defaultDue;
  return (
    <form
      className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-2 pl-4 focus-within:border-primary/40 focus-within:ring-3 focus-within:ring-ring/30"
      onSubmit={(e) => {
        e.preventDefault();
        if (!parsed.title.trim()) return;
        onAdd({ title: parsed.title, due, priority: parsed.priority, repeat: parsed.repeat });
        setText("");
      }}
    >
      <PlusIcon className="size-5 shrink-0 text-primary" aria-hidden="true" />
      <label htmlFor="todo-quick" className="sr-only">
        Add a to-do
      </label>
      <input
        id="todo-quick"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={repeats ? 'Add a to-do… try "Pay rent every month !high"' : 'Add a to-do… try "Pay bills tomorrow !high"'}
        autoComplete="off"
        maxLength={200}
        className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
      />
      {text.trim() && (
        <span className="flex items-center gap-1.5 text-xs" aria-live="polite">
          {due && (
            <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1">
              <CalendarIcon className="size-3.5" /> {dueLabel(due, today).text}
            </span>
          )}
          {parsed.priority > 0 && (
            <span className={cn("inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1", PRIORITIES[parsed.priority].color)}>
              <FlagIcon className="size-3.5" /> {PRIORITIES[parsed.priority].label}
            </span>
          )}
          {parsed.repeat && (
            <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1">
              <Repeat2Icon className="size-3.5" /> {REPEATS.find((r) => r.value === parsed.repeat)!.label}
            </span>
          )}
        </span>
      )}
      <Button type="submit" className="h-10 rounded-xl px-4" disabled={!parsed.title.trim()}>
        Add
      </Button>
    </form>
  );
}

function Group({
  title,
  sub,
  tone,
  todos,
  empty,
  ...row
}: {
  title: string;
  sub?: string;
  tone?: "bad";
  todos: Todo[];
  empty?: string;
  today: string;
  onToggle: (t: Todo) => void;
  onEdit: (t: Todo) => void;
  onRemove: (t: Todo) => void;
}) {
  if (todos.length === 0) return empty ? <Empty text={empty} /> : null;
  return (
    <section aria-label={title} className="grid gap-1.5">
      <h2 className={cn("flex items-baseline gap-2 px-1 font-heading text-base font-semibold", tone === "bad" && "text-destructive")}>
        {title}
        {sub && <span className="text-xs font-normal text-muted-foreground">{sub}</span>}
        <span className="text-xs font-normal text-muted-foreground tabular-nums">{todos.length}</span>
      </h2>
      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {todos.map((t) => (
          <TodoRow key={t.id} todo={t} {...row} />
        ))}
      </ul>
    </section>
  );
}

function TodoRow({ todo, today, onToggle, onEdit, onRemove }: { todo: Todo; today: string; onToggle: (t: Todo) => void; onEdit: (t: Todo) => void; onRemove: (t: Todo) => void }) {
  const done = Boolean(todo.completed_at);
  const p = PRIORITIES[todo.priority] ?? PRIORITIES[0];
  const due = todo.due_date ? dueLabel(todo.due_date, today) : null;
  return (
    <li
      className={cn(
        "group/row flex cursor-pointer items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/40 md:px-4",
        done && "bg-muted/20",
      )}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        onEdit(todo);
      }}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={done ? `Mark “${todo.title}” as not done` : `Mark “${todo.title}” as done`}
        onClick={() => onToggle(todo)}
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          done ? "border-status-done bg-status-done text-white" : cn(p.ring, "hover:bg-muted"),
        )}
      >
        {done && <CheckIcon className="check-pop size-3.5" strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm", done ? "text-muted-foreground line-through decoration-muted-foreground/50" : "font-medium")}>{todo.title}</p>
        {(due || todo.notes || todo.repeat) && (
          <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
            {due && !done && (
              <span className={cn("inline-flex items-center gap-1", due.tone === "overdue" && "font-medium text-destructive", due.tone === "today" && "font-medium text-primary")}>
                <CalendarIcon className="size-3" /> {due.text}
              </span>
            )}
            {todo.repeat && !done && (
              <span className="inline-flex items-center gap-1" title={repeatLabel(todo.repeat, todo.due_date ?? today)}>
                <Repeat2Icon className="size-3" />
                <span className="sr-only">{repeatLabel(todo.repeat, todo.due_date ?? today)}</span>
              </span>
            )}
            {todo.notes && <span className="truncate">{todo.notes}</span>}
          </p>
        )}
      </div>
      {todo.priority > 0 && !done && (
        <span className={cn("inline-flex items-center gap-1 text-xs font-medium", p.color)} title={`${p.label} priority`}>
          <FlagIcon className="size-3.5" />
          <span className="hidden sm:inline">{p.short}</span>
        </span>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground md:opacity-0 md:group-hover/row:opacity-100 md:focus-visible:opacity-100"
        onClick={() => onRemove(todo)}
        aria-label={`Delete “${todo.title}”`}
      >
        <Trash2Icon />
      </Button>
    </li>
  );
}

function TodoDialog({ todo, today, repeatReady, onClose, onDelete }: { todo: Todo | null; today: string; repeatReady: boolean; onClose: () => void; onDelete: (t: Todo) => void }) {
  return (
    <Dialog open={Boolean(todo)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-0 p-0 sm:max-w-lg">{todo && <TodoForm key={todo.id} todo={todo} today={today} repeatReady={repeatReady} onClose={onClose} onDelete={onDelete} />}</DialogContent>
    </Dialog>
  );
}

function TodoForm({ todo, today, repeatReady, onClose, onDelete }: { todo: Todo; today: string; repeatReady: boolean; onClose: () => void; onDelete: (t: Todo) => void }) {
  const [repeat, setRepeat] = useState<Repeat | null>(todo.repeat ?? null);
  const [title, setTitle] = useState(todo.title);
  const [notes, setNotes] = useState(todo.notes ?? "");
  const [priority, setPriority] = useState(todo.priority);
  const [due, setDue] = useState(todo.due_date ?? "");
  const [pending, start] = useTransition();
  const quick = [
    { label: "Today", value: today },
    { label: "Tomorrow", value: addDays(today, 1) },
    { label: "Next week", value: addDays(today, 7) },
    { label: "No date", value: "" },
  ];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await safe(updateTodo(todo.id, { title, notes, priority, dueDate: due || null, ...(repeatReady ? { repeat } : {}) }));
          if (res.ok) {
            toast.success("Saved");
            onClose();
          } else toast.error(res.error);
        });
      }}
    >
      <div className="flex items-start gap-3 border-b px-5 pt-5 pb-4 pr-12">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
          <TodoIcon className="size-5.5" />
        </span>
        <div>
          <DialogTitle className="text-lg font-semibold">Edit to-do</DialogTitle>
          <DialogDescription>{repeatReady ? "Priority, due date, repeat and notes." : "Priority, due date and notes."}</DialogDescription>
        </div>
      </div>
      <div className="grid gap-5 p-5">
        <div className="grid gap-1.5">
          <Label htmlFor="todo-title">Title</Label>
          <Input id="todo-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} className="h-11 text-base" />
        </div>
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Priority</legend>
          <div className="grid grid-cols-4 gap-1.5">
            {PRIORITIES.map((p) => (
              <button
                key={p.value}
                type="button"
                aria-pressed={priority === p.value}
                onClick={() => setPriority(p.value)}
                className={cn(
                  "flex h-10 items-center justify-center gap-1.5 rounded-xl border text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  priority === p.value ? "border-primary/50 bg-primary/10 font-medium" : "text-muted-foreground hover:bg-muted/60",
                )}
              >
                <FlagIcon className={cn("size-3.5", p.color)} /> {p.label}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-2">
          <Label htmlFor="todo-due">Due</Label>
          <div className="flex flex-wrap gap-1.5">
            {quick.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => setDue(q.value)}
                className={cn("h-9 rounded-xl border px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50", due === q.value ? "border-primary/50 bg-primary/10 font-medium" : "text-muted-foreground hover:bg-muted/60")}
              >
                {q.label}
              </button>
            ))}
            <DatePicker id="todo-due" size="sm" value={due} onChange={setDue} clearable placeholder="Pick a day" className="w-auto min-w-44" />
          </div>
        </div>
        {repeatReady && (
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Repeat</legend>
            <div className="grid grid-cols-5 gap-1.5">
              {[{ value: null, label: "Never" }, ...REPEATS].map((r) => (
                <button
                  key={r.label}
                  type="button"
                  aria-pressed={repeat === r.value}
                  onClick={() => setRepeat(r.value)}
                  className={cn(
                    "flex h-10 items-center justify-center rounded-xl border px-1 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    repeat === r.value ? "border-primary/50 bg-primary/10 font-medium" : "text-muted-foreground hover:bg-muted/60",
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
            {repeat && (
              <p className="text-xs text-muted-foreground">
                {repeatLabel(repeat, due || today)}. Ticking it off adds the next one.
              </p>
            )}
          </fieldset>
        )}
        <div className="grid gap-1.5">
          <Label htmlFor="todo-notes">Notes</Label>
          <Textarea id="todo-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={2000} placeholder="Optional" />
        </div>
      </div>
      <div className="flex items-center gap-2 border-t px-5 py-3.5">
        <Button type="button" variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => onDelete(todo)}>
          <Trash2Icon /> Delete
        </Button>
        <Button type="button" variant="outline" className="ml-auto" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || !title.trim()}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
