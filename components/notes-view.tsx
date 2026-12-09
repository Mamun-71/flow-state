"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { AngryIcon, ArrowLeftIcon, FrownIcon, LaughIcon, MehIcon, PinIcon, PlusIcon, SearchIcon, SmileIcon, Trash2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { createNote, deleteNote, saveNote } from "@/actions/notes";
import { NotesIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate, formatDayLabel } from "@/lib/dates";
import type { Note } from "@/lib/database.types";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";

export const MOODS = [
  { value: 1, label: "Rough", icon: AngryIcon, color: "text-rose-500" },
  { value: 2, label: "Low", icon: FrownIcon, color: "text-orange-500" },
  { value: 3, label: "Okay", icon: MehIcon, color: "text-amber-500" },
  { value: 4, label: "Good", icon: SmileIcon, color: "text-lime-600 dark:text-lime-400" },
  { value: 5, label: "Great", icon: LaughIcon, color: "text-emerald-500" },
] as const;

/** #hashtags in the text are the note's tags (like Bear). */
export function tagsOf(body: string): string[] {
  return [...new Set([...body.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]{2,30})/gu)].map((m) => m[1].toLowerCase()))];
}

function titleOf(n: Pick<Note, "title" | "body">) {
  return n.title.trim() || n.body.trim().split("\n")[0].slice(0, 80) || "Untitled";
}

export function NotesView({ notes: initial, today }: { notes: Note[]; today: string }) {
  const [notes, setNotes] = useState(initial);
  const [selectedId, setSelectedId] = useState<string | null>(() => initial.find((n) => n.day === today)?.id ?? initial[0]?.id ?? null);
  const [mobileEditing, setMobileEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [creating, startCreate] = useTransition();

  const allTags = [...new Set(notes.flatMap((n) => tagsOf(n.body)))].sort();
  const q = query.trim().toLowerCase();
  const shown = notes
    .filter((n) => (!q || `${n.title}\n${n.body}`.toLowerCase().includes(q)) && (!tag || tagsOf(n.body).includes(tag)))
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
    <div className="grid gap-4 md:grid-cols-[19rem_minmax(0,1fr)] md:gap-6">
      {/* List */}
      <aside className={cn("grid content-start gap-3", mobileEditing && "hidden md:grid")} aria-label="Notes">
        <Button
          className="h-11 justify-start gap-2 rounded-2xl px-4 shadow-md shadow-primary/20"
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
                <h2 className="px-1 text-xs font-medium text-muted-foreground">{g.title}</h2>
                <ul className="grid gap-1.5">
                  {g.notes.map((n) => {
                    const mood = MOODS.find((m) => m.value === n.mood);
                    const snippet = n.title.trim() ? n.body.trim().slice(0, 90) : n.body.trim().split("\n").slice(1).join(" ").slice(0, 90);
                    return (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => open(n.id)}
                          aria-current={n.id === selectedId ? "true" : undefined}
                          className={cn(
                            "grid w-full gap-0.5 rounded-2xl border bg-card px-3.5 py-3 text-left shadow-xs transition-all outline-none hover:border-foreground/15 focus-visible:ring-3 focus-visible:ring-ring/50",
                            n.id === selectedId && "border-primary/40 bg-primary/[0.06] shadow-sm",
                          )}
                        >
                          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            {formatDayLabel(n.day, today)}
                            {n.pinned && <PinIcon className="size-3 text-primary" aria-label="Pinned" />}
                            {mood && <mood.icon className={cn("ml-auto size-4", mood.color)} aria-label={mood.label} />}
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
  );
}

type Draft = { day: string; title: string; body: string; mood: number | null; pinned: boolean };

function NoteEditor({
  note,
  today,
  onBack,
  onSaved,
  onDeleted,
}: {
  note: Note;
  today: string;
  onBack: () => void;
  onSaved: (n: Note) => void;
  onDeleted: (id: string) => void;
}) {
  const [draft, setDraft] = useState<Draft>({ day: note.day, title: note.title, body: note.body, mood: note.mood, pinned: note.pinned });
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
    <article className="flex min-h-[60dvh] flex-col overflow-hidden rounded-3xl border bg-card shadow-sm">
      <header className="flex flex-wrap items-center gap-2 border-b px-3 py-2.5 md:px-5">
        <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={() => (void flush(), onBack())} aria-label="Back to notes">
          <ArrowLeftIcon />
        </Button>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="sr-only">Day</span>
          <input
            type="date"
            value={draft.day}
            max={today}
            onChange={(e) => e.target.value && update({ day: e.target.value }, true)}
            className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
        </label>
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
          className="bg-transparent text-2xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground/50 md:text-3xl"
        />

        <fieldset className="flex flex-wrap items-center gap-1">
          <legend className="sr-only">Mood</legend>
          <span className="mr-1 text-xs text-muted-foreground">Mood</span>
          {MOODS.map((m) => (
            <button
              key={m.value}
              type="button"
              aria-pressed={draft.mood === m.value}
              onClick={() => update({ mood: draft.mood === m.value ? null : m.value }, true)}
              title={m.label}
              aria-label={m.label}
              className={cn(
                "flex size-9 items-center justify-center rounded-xl outline-none transition-all focus-visible:ring-3 focus-visible:ring-ring/50",
                draft.mood === m.value ? cn("scale-110 bg-muted", m.color) : "text-muted-foreground/60 hover:bg-muted hover:text-foreground",
              )}
            >
              <m.icon className="size-5" />
            </button>
          ))}
        </fieldset>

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
