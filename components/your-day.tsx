import Link from "next/link";
import { HabitsIcon, MoneyIcon, NotesIcon, TodoIcon } from "@/components/icons";
import { formatTaka } from "@/lib/money-rules";
import type { DaySnapshot } from "@/lib/snapshot";
import type { ModuleId } from "@/lib/modules";
import { cn } from "@/lib/utils";

const MOOD_WORDS = ["", "Rough day", "Low day", "Okay day", "Good day", "Great day"];

/** Your day across modules: one glance at habits, to-dos, spending and today's note. */
export function YourDay({ snap }: { snap: DaySnapshot }) {
  const tiles: { id: ModuleId; href: string; icon: typeof HabitsIcon; label: string; value: string; hint: string; progress?: number; done?: boolean }[] = [];

  if (snap.habits)
    tiles.push({
      id: "habits",
      href: "/habits",
      icon: HabitsIcon,
      label: "Habits",
      value: snap.habits.due ? `${snap.habits.kept}/${snap.habits.due}` : "–",
      hint: snap.habits.due === 0 ? "None scheduled today" : snap.habits.kept === snap.habits.due ? "All kept today" : "kept today",
      progress: snap.habits.due ? snap.habits.kept / snap.habits.due : undefined,
      done: snap.habits.due > 0 && snap.habits.kept === snap.habits.due,
    });
  if (snap.todo)
    tiles.push({
      id: "todo",
      href: "/todo",
      icon: TodoIcon,
      label: "To-Do",
      value: String(snap.todo.open),
      hint: snap.todo.overdue ? `${snap.todo.overdue} overdue · ${snap.todo.doneToday} done today` : snap.todo.open ? `due · ${snap.todo.doneToday} done today` : `Clear · ${snap.todo.doneToday} done today`,
      done: snap.todo.open === 0 && snap.todo.doneToday > 0,
    });
  if (snap.money)
    tiles.push({
      id: "money",
      href: "/money",
      icon: MoneyIcon,
      label: "Spent today",
      value: formatTaka(snap.money.spentToday),
      hint: snap.money.spentToday ? "See where it went" : "Nothing spent yet",
    });
  if (snap.note)
    tiles.push({
      id: "notes",
      href: "/notes",
      icon: NotesIcon,
      label: "Daily note",
      value: snap.note.written ? "Written" : "Not yet",
      hint: snap.note.written ? (snap.note.mood ? MOOD_WORDS[snap.note.mood] : "Saved") : "Two lines about today",
      done: snap.note.written,
    });

  if (tiles.length === 0) return null;

  return (
    <section aria-label="Your day" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t, i) => (
        <Link
          key={t.id}
          href={t.href}
          data-module={t.id}
          style={{ "--i": i } as React.CSSProperties}
          className="enter group relative overflow-hidden rounded-3xl border bg-card p-4 shadow-xs outline-none transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="pointer-events-none absolute -top-10 -right-10 size-28 rounded-full bg-primary/10 blur-2xl transition-opacity group-hover:opacity-100" aria-hidden="true" />
          <span className="relative flex items-center gap-2 text-xs text-muted-foreground">
            <span className={cn("flex size-7 items-center justify-center rounded-lg", t.done ? "bg-primary text-primary-foreground" : "bg-primary/12 text-primary")}>
              <t.icon className="size-4" />
            </span>
            {t.label}
          </span>
          <p className="relative mt-3 text-2xl font-bold tracking-tight tabular-nums">{t.value}</p>
          <p className="relative mt-0.5 truncate text-xs text-muted-foreground">{t.hint}</p>
          {t.progress !== undefined && (
            <div className="relative mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div className="bar-grow-x h-full rounded-full bg-primary" style={{ width: `${Math.max(4, t.progress * 100)}%` }} />
            </div>
          )}
        </Link>
      ))}
    </section>
  );
}
