"use client";

import { startTransition, useEffect, useOptimistic, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDownLeftIcon, ArrowRightIcon, ArrowUpRightIcon, CheckIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { createNote, saveNote } from "@/actions/notes";
import { createTodo, setTodoDone } from "@/actions/todos";
import { EntryDialog } from "@/components/money/entry-dialog";
import { EmotionPicker } from "@/components/notes-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { DailyReview } from "@/lib/daily";
import type { Emotion, Note, Todo } from "@/lib/database.types";
import { emotionOf } from "@/lib/emotions";
import { formatTaka } from "@/lib/money-rules";
import { safe } from "@/lib/safe";
import { dueLabel } from "@/lib/todo-rules";
import { cn } from "@/lib/utils";

/** Today's money: the day's entries, and quick buttons to add an expense or income. */
export function DailyMoney({ money, today }: { money: NonNullable<DailyReview["money"]>; today: string }) {
  const [open, setOpen] = useState(false);
  const catName = new Map(money.categories.map((c) => [c.id, c]));
  const accName = new Map(money.accounts.map((a) => [a.id, a.name]));

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setOpen(true)} className="h-9">
          <PlusIcon /> Add expense or income
        </Button>
        <Link href="/money" className="inline-flex h-9 items-center gap-1 px-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Money <ArrowRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      {money.entries.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Nothing recorded today.</p>
      ) : (
        <ul className="mt-3 divide-y rounded-2xl border">
          {money.entries.map((e) => {
            const cat = e.category_id ? catName.get(e.category_id) : undefined;
            const income = e.kind === "income";
            const label = e.kind === "transfer" ? `${accName.get(e.account_id) ?? "Account"} → ${accName.get(e.to_account_id ?? "") ?? "Account"}` : (cat?.name ?? "Uncategorized");
            return (
              <li key={e.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", income ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/12 text-rose-600 dark:text-rose-400")}>
                  {income ? <ArrowDownLeftIcon className="size-4" /> : <ArrowUpRightIcon className="size-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{label}</span>
                  {e.note && <span className="block truncate text-xs text-muted-foreground">{e.note}</span>}
                </span>
                <span className={cn("font-semibold tabular-nums", income && "text-status-done")}>
                  {income ? "+" : "−"}
                  {formatTaka(e.kind === "transfer" ? e.fee_poisha : e.amount_poisha).replace("−", "")}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <EntryDialog open={open} onOpenChange={setOpen} accounts={money.accounts} categories={money.categories} today={today} recurring={money.recurring} />
    </>
  );
}

type TodoChange = { type: "toggle"; id: string; done: boolean } | { type: "add"; todo: Todo };

/** Today's to-dos (due today or overdue, plus done today): tick them off or add one for today. */
export function DailyTodos({ todos: serverTodos, today }: { todos: Todo[]; today: string }) {
  const [todos, change] = useOptimistic(serverTodos, (list, c: TodoChange) =>
    c.type === "add" ? [c.todo, ...list] : list.map((t) => (t.id === c.id ? { ...t, completed_at: c.done ? new Date().toISOString() : null } : t)),
  );
  const [title, setTitle] = useState("");
  const open = todos.filter((t) => !t.completed_at);
  const done = todos.filter((t) => t.completed_at);

  function toggle(t: Todo) {
    const doneNow = !t.completed_at;
    startTransition(async () => {
      change({ type: "toggle", id: t.id, done: doneNow });
      const res = await safe(setTodoDone(t.id, doneNow));
      if (!res.ok) toast.error(res.error);
    });
  }

  function add() {
    const text = title.trim();
    if (!text) return;
    setTitle("");
    const now = new Date().toISOString();
    startTransition(async () => {
      change({ type: "add", todo: { id: `temp-${now}`, user_id: "", title: text, notes: null, priority: 0, due_date: today, completed_at: null, created_at: now, updated_at: now } });
      const res = await safe(createTodo({ title: text, priority: 0, dueDate: today }));
      if (!res.ok) toast.error(res.error);
    });
  }

  return (
    <div className="grid gap-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <label className="flex-1">
          <span className="sr-only">New to-do for today</span>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="Add a to-do for today" className="h-9" />
        </label>
        <Button type="submit" variant="outline" size="icon" className="size-9" disabled={!title.trim()} aria-label="Add to-do">
          <PlusIcon />
        </Button>
      </form>
      {todos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing due today.</p>
      ) : (
        <ul className="grid gap-1">
          {[...open, ...done].map((t) => {
            const due = t.due_date && !t.completed_at ? dueLabel(t.due_date, today) : null;
            return (
              <li key={t.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-muted/50">
                <button
                  type="button"
                  onClick={() => toggle(t)}
                  aria-pressed={Boolean(t.completed_at)}
                  aria-label={t.completed_at ? `Mark "${t.title}" not done` : `Mark "${t.title}" done`}
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    t.completed_at ? "border-emerald-600 bg-emerald-600 text-white" : "border-muted-foreground/50 hover:border-foreground",
                  )}
                >
                  {t.completed_at && <CheckIcon className="size-3.5" />}
                </button>
                <span className={cn("min-w-0 flex-1 truncate text-sm", t.completed_at && "text-muted-foreground line-through")}>{t.title}</span>
                {due && due.tone === "overdue" && <span className="shrink-0 text-xs text-destructive">{due.text}</span>}
              </li>
            );
          })}
        </ul>
      )}
      <Link href="/todo" className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
        All to-dos <ArrowRightIcon className="size-3" aria-hidden="true" />
      </Link>
    </div>
  );
}

/** Today's note: write straight in; saved a moment after you stop typing. */
export function DailyNote({ note: initial, today, emotionReady, allEmotions }: { note: Note | null; today: string; emotionReady: boolean; allEmotions: boolean }) {
  const [body, setBody] = useState(initial?.body ?? "");
  const [emotion, setEmotion] = useState<Emotion | null>(initial ? (emotionOf(initial)?.value ?? null) : null);
  const [status, setStatus] = useState<"saved" | "pending" | "saving" | "error">("saved");
  const note = useRef<Note | null>(initial);
  const [noteId, setNoteId] = useState(initial?.id ?? null);
  const latest = useRef({ body, emotion });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = useRef(false);
  const busy = useRef(false);

  async function flush() {
    clearTimeout(timer.current);
    if (!dirty.current || busy.current) return;
    busy.current = true;
    dirty.current = false;
    setStatus("saving");
    let failed = false;
    try {
      // The first words of the day make the note.
      if (!note.current) {
        const created = await safe(createNote(today));
        if (!created.ok || !created.data) throw new Error(created.ok ? "Couldn't start today's note." : created.error);
        note.current = created.data;
        setNoteId(created.data.id);
      }
      const n = note.current;
      const res = await safe(
        saveNote(n.id, { day: n.day, title: n.title, body: latest.current.body, pinned: n.pinned, ...(emotionReady ? { emotion: latest.current.emotion } : {}) }),
      );
      if (!res.ok) throw new Error(res.error);
      if (res.data) note.current = res.data;
      setStatus(dirty.current ? "pending" : "saved");
    } catch (e) {
      failed = true;
      dirty.current = true;
      setStatus("error");
      toast.error((e as Error).message);
    } finally {
      busy.current = false;
      // Typed more while saving: save that too (after a failure, wait for the next edit).
      if (dirty.current && !failed) timer.current = setTimeout(() => void flush(), 700);
    }
  }

  function update(patch: Partial<{ body: string; emotion: Emotion | null }>, immediate = false) {
    latest.current = { ...latest.current, ...patch };
    if (patch.body !== undefined) setBody(patch.body);
    if (patch.emotion !== undefined) setEmotion(patch.emotion);
    dirty.current = true;
    setStatus("pending");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), immediate ? 0 : 800);
  }

  // Save anything pending when leaving the page.
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  });
  useEffect(() => () => void flushRef.current(), []);

  return (
    <div className="grid gap-3">
      {emotionReady && <EmotionPicker value={emotion} allEmotions={allEmotions} onChange={(e) => update({ emotion: e }, true)} />}
      <label>
        <span className="sr-only">Today&apos;s note</span>
        <Textarea
          value={body}
          onChange={(e) => update({ body: e.target.value })}
          onBlur={() => void flush()}
          rows={6}
          placeholder="How did today go? What went well, what you'll change…"
          className="min-h-36 resize-y text-base md:text-sm"
        />
      </label>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span aria-live="polite">{status === "saving" ? "Saving…" : status === "pending" ? "Editing…" : status === "error" ? "Not saved" : body ? "Saved" : ""}</span>
        <Link href={noteId ? `/notes?note=${noteId}` : "/notes"} className="inline-flex items-center gap-1 underline-offset-4 hover:text-foreground hover:underline">
          Open in Notes <ArrowRightIcon className="size-3" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
