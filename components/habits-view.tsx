"use client";

import Link from "next/link";
import { startTransition, useState } from "react";
import { ArchiveIcon, ArchiveRestoreIcon, MoreHorizontalIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { deleteHabit, setHabitArchived } from "@/actions/habits";
import { HabitCheckin } from "@/components/habit-checkin";
import { HabitDialog } from "@/components/habit-dialog";
import { HabitQuickAdd } from "@/components/habit-quick-add";
import { FlameIcon, HabitsIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EDIT_WINDOW_DAYS, PRAYERS, daysLabel, isScheduled, type DayMark } from "@/lib/habit-rules";
import { addDays, formatDate, formatDayLabel } from "@/lib/dates";
import type { HabitView } from "@/lib/habits";
import type { Habit } from "@/lib/database.types";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";

const KIND_LABEL = { prayer: "Five prayers", do: "Do", avoid: "Avoid" } as const;

export function HabitsView({ active, archived, day, today }: { active: HabitView[]; archived: HabitView[]; day: string; today: string }) {
  const [dialog, setDialog] = useState<{ habit?: Habit; name?: string } | null>(null);
  const quickAdd = <HabitQuickAdd count={active.length + archived.length} onMoreOptions={(name) => setDialog({ name })} />;
  const dialogEl = (
    <HabitDialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)} habit={dialog?.habit} initialName={dialog?.name} />
  );
  const [confirmDelete, setConfirmDelete] = useState<HabitView | null>(null);

  const scheduled = active.filter((h) => isScheduled(h.days, day));
  const others = active.filter((h) => !isScheduled(h.days, day));
  const kept = scheduled.filter((h) => h.logs[day]?.status === "kept").length;
  const days = Array.from({ length: EDIT_WINDOW_DAYS + 1 }, (_, i) => addDays(today, -i));

  const archive = (h: HabitView, value: boolean) =>
    startTransition(async () => {
      const res = await safe(setHabitArchived(h.id, value));
      if (res.ok) toast.success(value ? `Archived “${h.name}”. Its history is kept.` : `Restored “${h.name}”`);
      else toast.error(res.error);
    });

  const remove = (h: HabitView) =>
    startTransition(async () => {
      setConfirmDelete(null);
      const res = await safe(deleteHabit(h.id));
      if (res.ok) toast.success(`Deleted “${h.name}”`);
      else toast.error(res.error);
    });

  if (active.length === 0 && archived.length === 0) {
    return (
      <div className="grid gap-4">
        {quickAdd}
        <div className="flex flex-col items-center rounded-3xl border border-dashed bg-card/50 px-6 py-12 text-center">
          <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <HabitsIcon className="size-8" />
          </span>
          <p className="text-base font-semibold">Start with one habit</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Type any habit above and press Enter, or pick a ready-made one: Namaz, No smoking, Exercise, Quran.
          </p>
          <Button variant="outline" className="mt-6 h-11 gap-2 rounded-xl px-5" onClick={() => setDialog({})}>
            <PlusIcon /> Choose from ready-made habits
          </Button>
        </div>
        {dialogEl}
      </div>
    );
  }

  return (
    <div className="grid gap-8">
      {quickAdd}
      {/* Review: check in for today or the two days before */}
      <section aria-label="Daily check-in" className="grid gap-5 rounded-3xl border bg-card p-5 md:p-6">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0">
            <h2 className="font-heading text-lg font-semibold tracking-tight">Check in for {day === today ? "today" : formatDayLabel(day, today).toLowerCase()}</h2>
            <p className="text-sm text-muted-foreground">{formatDate(day, "EEEE, d MMMM")}</p>
          </div>
          <nav aria-label="Day" className="ml-auto flex gap-1 rounded-xl bg-muted p-1">
            {days.map((d) => (
              <Link
                key={d}
                href={d === today ? "/habits" : `/habits?day=${d}`}
                aria-current={d === day ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                  d === day && "bg-background font-medium text-foreground shadow-xs",
                )}
              >
                {d === today ? "Today" : d === addDays(today, -1) ? "Yesterday" : formatDate(d, "EEE")}
              </Link>
            ))}
          </nav>
        </div>
        {scheduled.length > 0 && (
          <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
            <p className="font-heading leading-none font-semibold tracking-[-0.04em] tabular-nums">
              <span className="text-5xl">{kept}</span>
              <span className="text-2xl text-muted-foreground"> of {scheduled.length}</span>
              <span className="ml-2 font-sans text-sm font-normal tracking-normal text-muted-foreground">kept</span>
            </p>
            <ol className="flex h-2.5 min-w-40 flex-1 gap-[3px]" aria-label="Each habit this day">
              {scheduled.map((h) => {
                const status = h.logs[day]?.status;
                return (
                  <li
                    key={h.id}
                    title={`${h.name}: ${status ? MARK_LABEL[status] : "not marked yet"}`}
                    className={cn("flex-1 rounded-full", status ? MARK_CLASS[status] : "bg-muted")}
                  >
                    <span className="sr-only">
                      {h.name}: {status ? MARK_LABEL[status] : "not marked yet"}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
        {scheduled.length === 0 && <p className="text-sm text-muted-foreground">Nothing is scheduled for this day.</p>}
        {scheduled.length > 0 && <HabitCheckin key={day} habits={scheduled} day={day} />}
        {others.length > 0 && (
          <details className="group">
            <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
              {others.length} not scheduled this day
            </summary>
            <div className="mt-2">
              <HabitCheckin key={`${day}-off`} habits={others} day={day} />
            </div>
          </details>
        )}
        <p className="text-xs text-muted-foreground">
          Forgot? You can still mark the {EDIT_WINDOW_DAYS} days before today. Rest days and partly done days don&apos;t break a streak.
        </p>
      </section>

      {/* Progress */}
      <section aria-label="Progress" className="grid gap-4">
        <div className="flex items-center gap-3">
          <h2 className="font-heading text-lg font-semibold tracking-tight">Progress</h2>
          <Button className="ml-auto h-10 gap-2 rounded-xl px-4" onClick={() => setDialog({})}>
            <PlusIcon /> Add habit
          </Button>
        </div>
        <div className="grid gap-3 md:grid-cols-2 [&>*]:min-w-0">
          {active.map((h) => (
            <HabitCard
              key={h.id}
              habit={h}
              onEdit={() => setDialog({ habit: h })}
              onArchive={() => archive(h, true)}
              onDelete={() => setConfirmDelete(h)}
            />
          ))}
        </div>
      </section>

      {archived.length > 0 && (
        <details className="rounded-3xl border bg-card/50 p-4 md:p-5">
          <summary className="cursor-pointer text-sm font-medium">Archived ({archived.length})</summary>
          <ul className="mt-3 grid gap-2">
            {archived.map((h) => (
              <li key={h.id} className="flex items-center gap-3 rounded-2xl border bg-card px-3 py-2.5">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: h.color ?? "var(--primary)" }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm">{h.name}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{h.stats.keptDays} kept</span>
                <Button variant="outline" size="sm" className="h-8" onClick={() => archive(h, false)}>
                  <ArchiveRestoreIcon /> Restore
                </Button>
                <Button variant="ghost" size="icon-sm" className="text-destructive" onClick={() => setConfirmDelete(h)} aria-label={`Delete ${h.name}`}>
                  <Trash2Icon />
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {confirmDelete && (
        <div role="alertdialog" aria-labelledby="del-title" className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-2xl border bg-popover p-4 shadow-xl md:bottom-8">
          <p id="del-title" className="font-medium">Delete “{confirmDelete.name}” and all its check-ins?</p>
          <p className="mt-1 text-sm text-muted-foreground">This can&apos;t be undone. To keep the history, archive it instead.</p>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            {!confirmDelete.archived_at && (
              <Button variant="outline" onClick={() => (archive(confirmDelete, true), setConfirmDelete(null))}>
                Archive instead
              </Button>
            )}
            <Button variant="destructive" onClick={() => remove(confirmDelete)}>
              Delete
            </Button>
          </div>
        </div>
      )}

      {dialogEl}
    </div>
  );
}

const MARK_CLASS: Record<DayMark, string> = {
  kept: "bg-status-done",
  partial: "bg-status-done/40",
  rest: "bg-muted-foreground/25",
  missed: "bg-destructive/45",
  none: "bg-muted-foreground/15",
  open: "bg-muted ring-1 ring-inset ring-border",
  off: "bg-transparent",
};
const MARK_LABEL: Record<DayMark, string> = {
  kept: "kept",
  partial: "partly done",
  rest: "rest day",
  missed: "missed",
  none: "not marked",
  open: "not marked yet",
  off: "not scheduled",
};

function HabitCard({ habit, onEdit, onArchive, onDelete }: { habit: HabitView; onEdit: () => void; onArchive: () => void; onDelete: () => void }) {
  const s = habit.stats;
  const color = habit.color ?? "var(--primary)";
  const isPrayer = habit.kind === "prayer";

  return (
    <article className="rounded-3xl border bg-card p-5">
      <header className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-2 font-heading text-[1.05rem] font-semibold tracking-tight">
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
            <span className="truncate">{habit.name}</span>
          </h3>
          <p className="text-xs text-muted-foreground">
            {KIND_LABEL[habit.kind]}
            {habit.kind === "do" && habit.target > 1 ? ` · ${habit.target}${habit.unit ? ` ${habit.unit}` : ""} a day` : ""} · {daysLabel(habit.days)}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Actions for ${habit.name}`} />}>
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={onEdit}>
              <PencilIcon /> Edit
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onArchive}>
              <ArchiveIcon /> Archive
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={onDelete}>
              <Trash2Icon /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <dl className="mt-4 grid grid-cols-3 divide-x rounded-2xl border">
        <div className="px-3 py-2.5">
          <dt className="text-xs text-muted-foreground">Streak</dt>
          <dd className={cn("flex items-center gap-1 text-xl font-semibold tabular-nums", s.current > 0 && "text-status-over")}>
            {s.current > 0 && <FlameIcon className="size-4.5" aria-hidden="true" />}
            {s.current}
          </dd>
        </div>
        <div className="px-3 py-2.5">
          <dt className="text-xs text-muted-foreground">Best</dt>
          <dd className="text-xl font-semibold tabular-nums">{s.best}</dd>
        </div>
        <div className="px-3 py-2.5">
          <dt className="text-xs text-muted-foreground">{habit.kind === "avoid" ? "Clean days" : "Kept days"}</dt>
          <dd className="text-xl font-semibold tabular-nums">{s.keptDays}</dd>
        </div>
      </dl>

      <p className="mt-3 text-sm">
        <span className="text-muted-foreground">This week: </span>
        {isPrayer ? (
          <span className="font-medium tabular-nums">
            {s.week.prayers} of {s.week.prayersPossible} prayers
          </span>
        ) : (
          <span className="font-medium tabular-nums">
            {s.week.kept} of {s.week.scheduled} days
          </span>
        )}
        {s.scheduledDays > 0 && (
          <span className="text-muted-foreground tabular-nums"> · {Math.round((s.keptDays / s.scheduledDays) * 100)}% overall</span>
        )}
      </p>

      <ol className="mt-3 grid grid-cols-[repeat(30,minmax(0,1fr))] gap-[3px]" aria-label="Last 30 days">
        {s.recent.map((r) => (
          <li
            key={r.day}
            title={`${formatDate(r.day, "EEE d MMM")}: ${MARK_LABEL[r.mark]}`}
            className={cn("aspect-[1/2.2] rounded-[3px]", MARK_CLASS[r.mark])}
          >
            <span className="sr-only">
              {formatDate(r.day, "EEE d MMM")}: {MARK_LABEL[r.mark]}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
        <span>30 days ago</span>
        <span>Today</span>
      </p>
      {isPrayer && s.week.prayersPossible > 0 && s.week.prayers < s.week.prayersPossible && (
        <p className="mt-2 text-xs text-muted-foreground">
          Every prayer counts, even after a missed one. {PRAYERS.length * 7} a week is the full set.
        </p>
      )}
    </article>
  );
}
