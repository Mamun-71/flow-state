"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeftIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, PinIcon, PlusIcon, SearchIcon, Trash2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { createNote, deleteNote, saveNote } from "@/actions/notes";
import { NotesIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { addDays, formatDate, formatDayLabel } from "@/lib/dates";
import type { Emotion, Note } from "@/lib/database.types";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";
import { EMOTIONS, EMOTION_GROUPS, FIRST_EMOTIONS, emotionOf, mostFelt } from "@/lib/emotions";

/** #hashtags in the text are the note's tags (like Bear). */
export function tagsOf(body: string): string[] {
  return [...new Set([...body.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]{2,30})/gu)].map((m) => m[1].toLowerCase()))];
}

function titleOf(n: Pick<Note, "title" | "body">) {
  return n.title.trim() || n.body.trim().split("\n")[0].slice(0, 80) || "Untitled";
}

export function NotesView({
  notes: initial,
  today,
  openId,
  emotionReady = true,
  allEmotions = true,
}: {
  notes: Note[];
  today: string;
  openId?: string;
  emotionReady?: boolean;
  /** False until 011 is run: only the first eleven emotions can be saved. */
  allEmotions?: boolean;
}) {
  const [notes, setNotes] = useState(initial);
  const [selectedId, setSelectedId] = useState<string | null>(() => (openId && initial.some((n) => n.id === openId) ? openId : (initial.find((n) => n.day === today)?.id ?? initial[0]?.id ?? null)));
  // Opened from search: go straight to the note on a phone too.
  const [mobileEditing, setMobileEditing] = useState(() => Boolean(openId && initial.some((n) => n.id === openId)));
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [feeling, setFeeling] = useState<Emotion | null>(null);
  const [creating, startCreate] = useTransition();

  const allTags = [...new Set(notes.flatMap((n) => tagsOf(n.body)))].sort();
  // Emotions used in notes, the most used first.
  const feelingCount = new Map<Emotion, number>();
  for (const n of notes) {
    const e = emotionOf(n);
    if (e) feelingCount.set(e.value, (feelingCount.get(e.value) ?? 0) + 1);
  }
  const feelings = [...feelingCount].sort((x, y) => y[1] - x[1]).map(([value, count]) => ({ ...EMOTIONS.find((e) => e.value === value)!, count }));
  const q = query.trim().toLowerCase();
  const shown = notes
    .filter(
      (n) =>
        (!q || `${n.title}\n${n.body}`.toLowerCase().includes(q)) &&
        (!tag || tagsOf(n.body).includes(tag)) &&
        (!feeling || emotionOf(n)?.value === feeling),
    )
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.day.localeCompare(a.day) || b.updated_at.localeCompare(a.updated_at));
  const selected = notes.find((n) => n.id === selectedId) ?? null;
  const todaysNote = notes.find((n) => n.day === today);

  function open(id: string) {
    setSelectedId(id);
    setMobileEditing(true);
  }

  function newNote(day: string) {
    startCreate(async () => {
      const res = await safe(createNote(day));
      if (res.ok && res.data) {
        setNotes((list) => [res.data!, ...list]);
        open(res.data.id);
      } else if (!res.ok) toast.error(res.error);
    });
  }

  // Group the list: pinned, then by month.
  const groups: { key: string; title: string; notes: Note[] }[] = [];
  for (const n of shown) {
    const key = n.pinned ? "pinned" : n.day.slice(0, 7);
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = { key, title: n.pinned ? "Pinned" : formatDate(`${key}-01`, "MMMM yyyy"), notes: [] };
      groups.push(g);
    }
    g.notes.push(n);
  }

  return (
    <div className="grid gap-6">
      <NotesLedger notes={notes} today={today} />
      <FeelingsMonth
        notes={notes}
        today={today}
        onOpen={(id) => {
          setQuery("");
          setTag(null);
          setFeeling(null);
          open(id);
        }}
      />
    <div className="grid gap-4 md:grid-cols-[19rem_minmax(0,1fr)] md:gap-6">
      {/* List */}
      <aside className={cn("grid content-start gap-3", mobileEditing && "hidden md:grid")} aria-label="Notes">
        <Button
          className="h-11 justify-start gap-2 rounded-xl px-4"
          disabled={creating}
          onClick={() => (todaysNote ? open(todaysNote.id) : newNote(today))}
        >
          <NotesIcon className="size-5" />
          {todaysNote ? "Open today's note" : "Write today's note"}
        </Button>
        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Search notes</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes" className="h-9 rounded-xl pl-9" />
          </label>
          <Button variant="outline" size="icon" className="size-9 rounded-xl" disabled={creating} onClick={() => newNote(today)} aria-label="New note">
            <PlusIcon />
          </Button>
        </div>
        {allTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {allTags.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tag === t}
                onClick={() => setTag(tag === t ? null : t)}
                className={cn(
                  "h-7 rounded-full px-2.5 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  tag === t ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
                )}
              >
                #{t}
              </button>
            ))}
          </div>
        )}

        {feelings.length > 0 && (
          <div className="flex flex-wrap gap-1.5" aria-label="Filter by emotion">
            {feelings.map((e) => (
              <button
                key={e.value}
                type="button"
                aria-pressed={feeling === e.value}
                onClick={() => setFeeling(feeling === e.value ? null : e.value)}
                className={cn(
                  "inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  feeling === e.value ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
                )}
              >
                <span aria-hidden="true">{e.emoji}</span>
                {e.label}
                <span className="tabular-nums opacity-70">{e.count}</span>
              </button>
            ))}
          </div>
        )}

        {notes.length === 0 ? (
          <p className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            No notes yet. Write a few lines about today: what went well, what you&apos;ll change.
          </p>
        ) : shown.length === 0 ? (
          <p className="px-1 text-sm text-muted-foreground">No notes match.</p>
        ) : (
          <div className="grid gap-4 md:max-h-[calc(100dvh-16rem)] md:overflow-y-auto md:pr-1">
            {groups.map((g) => (
              <section key={g.key} aria-label={g.title} className="grid gap-1.5">
                <h2 className="px-1 font-heading text-sm font-semibold">{g.title}</h2>
                <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
                  {g.notes.map((n) => {
                    const emotion = emotionOf(n);
                    const snippet = n.title.trim() ? n.body.trim().slice(0, 90) : n.body.trim().split("\n").slice(1).join(" ").slice(0, 90);
                    return (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => open(n.id)}
                          aria-current={n.id === selectedId ? "true" : undefined}
                          className={cn(
                            "relative grid w-full gap-0.5 px-3.5 py-3 text-left transition-colors outline-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                            n.id === selectedId && "bg-primary/[0.07] before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary",
                          )}
                        >
                          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            {formatDayLabel(n.day, today)}
                            {n.pinned && <PinIcon className="size-3 text-primary" aria-label="Pinned" />}
                            {emotion && (
                              <span className="ml-auto text-sm leading-none" role="img" aria-label={emotion.label} title={emotion.label}>
                                {emotion.emoji}
                              </span>
                            )}
                          </span>
                          <span className="truncate text-sm font-medium">{titleOf(n)}</span>
                          {snippet && <span className="line-clamp-2 text-xs text-muted-foreground">{snippet}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </aside>

      {/* Editor */}
      <div className={cn(!mobileEditing && "hidden md:block")}>
        {selected ? (
          <NoteEditor
            key={selected.id}
            note={selected}
            today={today}
            emotionReady={emotionReady}
            allEmotions={allEmotions}
            onBack={() => setMobileEditing(false)}
            onSaved={(saved) => setNotes((list) => list.map((n) => (n.id === saved.id ? saved : n)))}
            onDeleted={(id) => {
              setNotes((list) => list.filter((n) => n.id !== id));
              setSelectedId(null);
              setMobileEditing(false);
            }}
          />
        ) : (
          <div className="flex min-h-80 flex-col items-center justify-center rounded-3xl border border-dashed text-center text-sm text-muted-foreground">
            <NotesIcon className="mb-3 size-10 text-primary/60" />
            Pick a note, or write today&apos;s.
          </div>
        )}
      </div>
    </div>
    </div>
  );
}

/** The journal at a glance: how much, how often, and how the days felt. */
function NotesLedger({ notes, today }: { notes: Note[]; today: string }) {
  const days = new Set(notes.map((n) => n.day));
  const month = today.slice(0, 7);
  const monthDays = [...days].filter((d) => d.startsWith(month)).length;
  const dayOfMonth = Number(today.slice(8));

  // Consecutive days with a note, ending today (or yesterday, if today isn't written yet).
  let streak = 0;
  let d = days.has(today) ? today : addDays(today, -1);
  while (days.has(d)) {
    streak++;
    d = addDays(d, -1);
  }

  // Emotion per day for the last 14 days (the latest note's that day).
  const byDay = new Map<string, ReturnType<typeof emotionOf>>();
  for (const n of [...notes].sort((a, b) => a.updated_at.localeCompare(b.updated_at))) {
    const e = emotionOf(n);
    if (e) byDay.set(n.day, e);
  }
  const strip = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const top = mostFelt(strip.map((day) => byDay.get(day)?.value));

  const words = notes.reduce((a, n) => a + (n.body.trim() ? n.body.trim().split(/\s+/).length : 0), 0);

  return (
    <section aria-label="Overview" className="grid grid-cols-3 overflow-hidden rounded-3xl border bg-card lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
      <div className="col-span-3 flex flex-col p-5 md:p-6 lg:col-span-1">
        <p className="text-sm text-muted-foreground">Days written this month</p>
        <p className="mt-2 font-heading text-5xl leading-none font-semibold tracking-[-0.04em] tabular-nums">
          {monthDays}
          <span className="ml-2 text-2xl font-medium tracking-tight text-muted-foreground">of {dayOfMonth}</span>
        </p>
        <p className="mt-3 text-xs text-muted-foreground tabular-nums">
          {days.has(today) ? "Today's page is written" : "Today's page is still blank"}
        </p>
      </div>
      <LedgerEntry label="Writing streak" value={`${streak} ${streak === 1 ? "day" : "days"}`}>
        {streak ? "In a row, up to now" : "Write today to start one"}
      </LedgerEntry>
      <LedgerEntry label="All notes" value={String(notes.length)} className="border-l">
        {words.toLocaleString()} {words === 1 ? "word" : "words"} in all
      </LedgerEntry>
      <div className="flex min-w-0 flex-col border-t border-l p-3 sm:p-5 md:p-6 lg:border-t-0">
        <p className="text-sm text-muted-foreground">Felt most, last 14 days</p>
        <p className="mt-2 truncate text-xl font-semibold tracking-tight sm:text-2xl">{top ? `${top.emoji} ${top.label}` : "–"}</p>
        <ol className="mt-auto grid grid-cols-7 gap-0.5 pt-3 text-center text-xs leading-5" aria-label="Emotion each day">
          {strip.map((day) => {
            const e = byDay.get(day);
            return (
              <li key={day} title={`${formatDate(day, "EEE d MMM")}: ${e ? e.label : "none"}`} className={cn("rounded-[4px]", !e && "bg-muted")}>
                <span aria-hidden="true">{e ? e.emoji : "\u00a0"}</span>
                <span className="sr-only">
                  {formatDate(day, "d MMM")}: {e ? e.label : "none"}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/** One month as a calendar, each day showing how you felt; tap a day to open its note. */
function FeelingsMonth({ notes, today, onOpen }: { notes: Note[]; today: string; onOpen: (id: string) => void }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  // The latest note of each day (and its emotion).
  const byDay = new Map<string, Note>();
  for (const n of [...notes].sort((a, b) => a.updated_at.localeCompare(b.updated_at))) {
    if (n.day.startsWith(month) && (emotionOf(n) || !byDay.has(n.day))) byDay.set(n.day, n);
  }
  const first = `${month}-01`;
  const nextMonth = `${addDays(first, 32).slice(0, 7)}-01`;
  const length = Number(addDays(nextMonth, -1).slice(8));
  const days = Array.from({ length }, (_, i) => addDays(first, i));
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 2) % 7; // weeks start on Friday
  const count = new Map<string, number>();
  for (const n of byDay.values()) {
    const e = emotionOf(n);
    if (e) count.set(e.value, (count.get(e.value) ?? 0) + 1);
  }
  const summary = [...count].sort((a, b) => b[1] - a[1]).map(([v, c]) => ({ ...EMOTIONS.find((e) => e.value === v)!, c }));
  const shift = (by: number) => setMonth(addDays(`${month}-15`, by * 30).slice(0, 7));
  const earliest = notes.reduce((m, n) => (n.day < m ? n.day : m), today).slice(0, 7);

  return (
    <details className="group rounded-3xl border bg-card">
      <summary className="flex cursor-pointer items-center gap-2 p-4 font-heading text-base font-semibold marker:content-none md:px-6">
        How I felt
        <span className="truncate text-sm font-normal text-muted-foreground">
          {summary.length ? summary.slice(0, 4).map((e) => `${e.emoji} ${e.c}`).join("  ") : "No emotions picked yet"}
        </span>
        <ChevronDownIcon className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="grid gap-3 px-4 pb-5 md:px-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="icon-sm" onClick={() => shift(-1)} disabled={month <= earliest} aria-label="Previous month">
            <ChevronLeftIcon />
          </Button>
          <p className="text-sm font-medium">{formatDate(first, "MMMM yyyy")}</p>
          <Button variant="ghost" size="icon-sm" onClick={() => shift(1)} disabled={month >= today.slice(0, 7)} aria-label="Next month">
            <ChevronRightIcon />
          </Button>
        </div>
        <div className="mx-auto grid w-full max-w-md grid-cols-7 gap-1 text-center text-[10px] text-muted-foreground" aria-hidden="true">
          {["Fr", "Sa", "Su", "Mo", "Tu", "We", "Th"].map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <ol className="mx-auto grid w-full max-w-md grid-cols-7 gap-1">
          {days.map((day, i) => {
            const note = byDay.get(day);
            const e = note ? emotionOf(note) : undefined;
            const label = `${formatDate(day, "EEE d MMM")}: ${note ? (e ? e.label : "written, no emotion") : day > today ? "still to come" : "no note"}`;
            return (
              <li key={day} style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}>
                {note ? (
                  <button
                    type="button"
                    onClick={() => onOpen(note.id)}
                    title={`${label}. Open the note.`}
                    className={cn(
                      "flex aspect-square w-full flex-col items-center justify-center rounded-lg bg-muted outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
                      day === today && "ring-2 ring-foreground/60",
                    )}
                  >
                    <span className="text-[9px] leading-none text-muted-foreground" aria-hidden="true">{Number(day.slice(8))}</span>
                    <span className="text-lg leading-tight" aria-hidden="true">{e ? e.emoji : "📝"}</span>
                    <span className="sr-only">{label}</span>
                  </button>
                ) : (
                  <span
                    title={label}
                    className={cn(
                      "flex aspect-square w-full items-center justify-center rounded-lg text-[10px] text-muted-foreground",
                      day > today ? "border border-dashed opacity-60" : "border",
                      day === today && "ring-2 ring-foreground/60",
                    )}
                  >
                    <span aria-hidden="true">{Number(day.slice(8))}</span>
                    <span className="sr-only">{label}</span>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </details>
  );
}

function LedgerEntry({ label, value, className, children }: { label: string; value: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col border-t p-3 sm:p-5 md:p-6 lg:border-t-0 lg:border-l", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-xl font-semibold tracking-tight whitespace-nowrap tabular-nums sm:text-2xl">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{children}</p>
    </div>
  );
}

type Draft = { day: string; title: string; body: string; emotion?: Emotion | null; pinned: boolean };

function NoteEditor({
  note,
  today,
  emotionReady,
  allEmotions,
  onBack,
  onSaved,
  onDeleted,
}: {
  note: Note;
  today: string;
  emotionReady: boolean;
  allEmotions: boolean;
  onBack: () => void;
  onSaved: (n: Note) => void;
  onDeleted: (id: string) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => ({
    day: note.day,
    title: note.title,
    body: note.body,
    // Before 010 there's no emotion column, so it isn't sent at all.
    ...(emotionReady ? { emotion: emotionOf(note)?.value ?? null } : {}),
    pinned: note.pinned,
  }));
  const [status, setStatus] = useState<"saved" | "pending" | "saving" | "error">("saved");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(draft);
  const dirty = useRef(false);

  async function flush() {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    dirty.current = false;
    setStatus("saving");
    const res = await safe(saveNote(note.id, latest.current));
    if (res.ok && res.data) {
      onSaved(res.data);
      setStatus(dirty.current ? "pending" : "saved");
    } else if (!res.ok) {
      dirty.current = true;
      setStatus("error");
      toast.error(res.error);
    }
  }

  function update(patch: Partial<Draft>, immediate = false) {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setDraft(next);
    dirty.current = true;
    setStatus("pending");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), immediate ? 0 : 700);
  }

  // Save anything pending when switching notes or leaving the page.
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  });
  useEffect(() => () => void flushRef.current(), []);

  const words = draft.body.trim() ? draft.body.trim().split(/\s+/).length : 0;
  const tags = tagsOf(draft.body);

  return (
    <article className="flex min-h-[60dvh] flex-col overflow-hidden rounded-3xl border bg-card">
      <header className="flex flex-wrap items-center gap-2 border-b px-3 py-2.5 md:px-5">
        <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={() => (void flush(), onBack())} aria-label="Back to notes">
          <ArrowLeftIcon />
        </Button>
        <DatePicker
          size="sm"
          value={draft.day}
          max={today}
          onChange={(d) => d && update({ day: d }, true)}
          aria-label="Day"
          className="w-auto min-w-44"
        />
        <div className="ml-auto flex items-center gap-1">
          <span className="mr-2 text-xs text-muted-foreground" aria-live="polite">
            {status === "saving" ? "Saving…" : status === "pending" ? "Editing…" : status === "error" ? "Not saved" : "Saved"}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-pressed={draft.pinned}
            onClick={() => update({ pinned: !draft.pinned }, true)}
            aria-label={draft.pinned ? "Unpin note" : "Pin note"}
            className={cn(draft.pinned && "text-primary")}
          >
            <PinIcon />
          </Button>
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={() => setConfirmDelete(true)} aria-label="Delete note">
            <Trash2Icon />
          </Button>
        </div>
      </header>

      {confirmDelete && (
        <div role="alert" className="flex flex-wrap items-center gap-2 border-b bg-destructive/[0.06] px-5 py-2.5 text-sm">
          <span className="flex-1">Delete this note? This can&apos;t be undone.</span>
          <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
            <XIcon /> Keep
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={async () => {
              clearTimeout(timer.current);
              dirty.current = false;
              const res = await safe(deleteNote(note.id));
              if (res.ok) {
                toast.success("Note deleted");
                onDeleted(note.id);
              } else toast.error(res.error);
            }}
          >
            Delete
          </Button>
        </div>
      )}

      <div className="grid flex-1 content-start gap-3 px-5 pt-5 pb-4 md:px-8 md:pt-7">
        <p className="text-sm text-muted-foreground">{formatDate(draft.day, "EEEE, d MMMM yyyy")}</p>
        <label htmlFor="note-title" className="sr-only">
          Title
        </label>
        <input
          id="note-title"
          value={draft.title}
          onChange={(e) => update({ title: e.target.value })}
          placeholder="Title"
          maxLength={200}
          className="bg-transparent font-heading text-3xl font-semibold tracking-[-0.03em] outline-none placeholder:text-muted-foreground/50 md:text-4xl"
        />

        {emotionReady ? (
          <EmotionPicker
            value={draft.emotion ?? null}
            allEmotions={allEmotions}
            onChange={(emotion) => update({ emotion }, true)}
          />
        ) : (
          <p className="text-xs text-muted-foreground">
            To pick an emotion, run <code className="rounded bg-muted px-1 py-0.5">supabase/010_habit_kinds_emotions.sql</code> in Supabase once.
          </p>
        )}

        <label htmlFor="note-body" className="sr-only">
          Note
        </label>
        <textarea
          id="note-body"
          value={draft.body}
          onChange={(e) => update({ body: e.target.value })}
          onBlur={() => void flush()}
          placeholder={"What happened today? What went well, what will you change?\n\nUse #tags to organise notes."}
          className="min-h-72 flex-1 resize-none bg-transparent text-base leading-relaxed outline-none placeholder:text-muted-foreground/50"
        />
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t px-5 py-2.5 text-xs text-muted-foreground md:px-8">
        <span className="tabular-nums">{words} {words === 1 ? "word" : "words"}</span>
        {tags.map((t) => (
          <span key={t} className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">
            #{t}
          </span>
        ))}
      </footer>
    </article>
  );
}

/** The note's emotion: one button showing it, which opens every emotion in four groups. */
export function EmotionPicker({ value, allEmotions, onChange }: { value: Emotion | null; allEmotions: boolean; onChange: (e: Emotion | null) => void }) {
  const [open, setOpen] = useState(false);
  const current = emotionOf({ emotion: value });
  const choices = allEmotions ? EMOTIONS : EMOTIONS.filter((e) => FIRST_EMOTIONS.has(e.value));

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="text-muted-foreground">Emotion:</span>
          {current ? (
            <>
              <span className="text-base leading-none" aria-hidden="true">
                {current.emoji}
              </span>
              <span className="font-medium">{current.label}</span>
            </>
          ) : (
            <span className="text-muted-foreground">choose</span>
          )}
          <ChevronDownIcon className={cn("size-3.5 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
        </button>
        {current && (
          <button type="button" onClick={() => onChange(null)} className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Clear
          </button>
        )}
      </div>

      {open && (
        <div className="grid gap-2.5 rounded-2xl border bg-muted/30 p-3">
          {EMOTION_GROUPS.map((group) => {
            const items = choices.filter((e) => e.group === group);
            if (items.length === 0) return null;
            return (
              <fieldset key={group} className="grid gap-1">
                <legend className="mb-1 text-xs font-medium text-muted-foreground">{group}</legend>
                <div className="flex flex-wrap gap-1">
                  {items.map((e) => {
                    const on = value === e.value;
                    return (
                      <button
                        key={e.value}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          onChange(on ? null : e.value);
                          setOpen(false);
                        }}
                        className={cn(
                          "flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                          on ? "border-primary/50 bg-primary/10 font-medium text-foreground" : "border-transparent bg-card text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <span className="text-base leading-none" aria-hidden="true">
                          {e.emoji}
                        </span>
                        {e.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
          {!allEmotions && (
            <p className="text-xs text-muted-foreground">
              More emotions (Victory, Heartbreak, Masjid…) come with <code className="rounded bg-muted px-1 py-0.5">supabase/011_job_post_no_emotions.sql</code>.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
