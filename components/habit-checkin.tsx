"use client";

import { startTransition, useOptimistic } from "react";
import { CheckIcon, MinusIcon, MoreHorizontalIcon, PlusIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { logHabit, type HabitLogInput } from "@/actions/habits";
import { FlameIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  PRAYERS,
  REST_DAYS_PER_MONTH,
  isScheduled,
  statusFor,
  type PrayerDetail,
  type PrayerKey,
  type PrayerMark,
} from "@/lib/habit-rules";
import type { HabitView } from "@/lib/habits";
import type { HabitStatus } from "@/lib/database.types";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";

type DayLog = { status: HabitStatus; value: number; detail: PrayerDetail } | null;
type Change = { habitId: string; log: DayLog };

const NEXT_MARK: Record<string, PrayerMark | undefined> = { none: "on_time", on_time: "late", late: "missed", missed: undefined };
const MARK_LABEL: Record<PrayerMark, string> = { on_time: "prayed on time", late: "prayed late", missed: "missed" };

function logOf(habit: HabitView, day: string): DayLog {
  const l = habit.logs[day];
  return l ? { status: l.status, value: l.value, detail: (l.detail ?? {}) as PrayerDetail } : null;
}

/** Check in every active habit for one day. Saves as you tap; the change shows at once. */
export function HabitCheckin({ habits, day, compact }: { habits: HabitView[]; day: string; compact?: boolean }) {
  const [logs, change] = useOptimistic(
    Object.fromEntries(habits.map((h) => [h.id, logOf(h, day)])) as Record<string, DayLog>,
    (state, c: Change) => ({ ...state, [c.habitId]: c.log }),
  );

  function save(habit: HabitView, input: Omit<HabitLogInput, "habitId" | "day">, optimistic: DayLog) {
    startTransition(async () => {
      change({ habitId: habit.id, log: optimistic });
      const res = await safe(logHabit({ habitId: habit.id, day, ...input }));
      if (!res.ok) toast.error(res.error);
    });
  }

  /** Save an entry, computing its status the same way the server does. */
  function saveEntry(habit: HabitView, entry: { value?: number; detail?: PrayerDetail; clean?: boolean }) {
    const next = statusFor(habit.kind, habit.target, entry);
    save(habit, entry, next ? { ...next, detail: entry.detail ?? {} } : null);
  }

  return (
    <ul className={cn("grid", compact ? "gap-1" : "gap-2")}>
      {habits.map((habit) => (
        <HabitRow
          key={habit.id}
          habit={habit}
          day={day}
          log={logs[habit.id] ?? null}
          compact={compact}
          onEntry={(entry) => saveEntry(habit, entry)}
          onMark={(mark) => save(habit, { mark }, { status: mark, value: 0, detail: {} })}
          onClear={() => save(habit, { value: 0, detail: {}, clean: undefined }, null)}
        />
      ))}
    </ul>
  );
}

function HabitRow({
  habit,
  day,
  log,
  compact,
  onEntry,
  onMark,
  onClear,
}: {
  habit: HabitView;
  day: string;
  log: DayLog;
  compact?: boolean;
  onEntry: (entry: { value?: number; detail?: PrayerDetail; clean?: boolean }) => void;
  onMark: (mark: "rest" | "missed") => void;
  onClear: () => void;
}) {
  const scheduled = isScheduled(habit.days, day);
  const restLeft = Math.max(0, REST_DAYS_PER_MONTH - habit.stats.restUsedThisMonth);
  const color = habit.color ?? "var(--primary)";
  const streak = habit.stats.current;

  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border bg-card px-3 py-2.5 transition-colors md:px-4",
        log?.status === "kept" && "border-status-done/35 bg-status-done/[0.06]",
        !scheduled && !log && "opacity-60",
      )}
    >
      <span className="h-8 w-1 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
      <div className="min-w-0 flex-1 basis-40">
        <p className="truncate text-sm font-medium">{habit.name}</p>
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          {log?.status === "rest" ? (
            <span>Rest day, the streak is safe</span>
          ) : !scheduled ? (
            <span>Not scheduled this day</span>
          ) : (
            <>
              <span className={cn("inline-flex items-center gap-1 tabular-nums", streak > 0 && "text-status-over")}>
                <FlameIcon className="size-3.5" />
                {streak} {streak === 1 ? "day" : "days"}
              </span>
              {!compact && <span className="tabular-nums">· {habit.stats.keptDays} kept in total</span>}
            </>
          )}
        </p>
      </div>

      <div className="flex items-center gap-1.5">
        {log?.status === "rest" ? (
          <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground">Rest day</span>
        ) : habit.kind === "prayer" ? (
          <PrayerChips detail={log?.detail ?? {}} onChange={(detail) => onEntry({ detail })} />
        ) : habit.kind === "avoid" ? (
          <AvoidToggle value={log ? log.status === "kept" : undefined} name={habit.name} onChange={(clean) => onEntry({ clean })} />
        ) : habit.target === 1 ? (
          <CheckToggle done={log?.status === "kept"} name={habit.name} onChange={(done) => onEntry({ value: done ? 1 : 0 })} />
        ) : (
          <Stepper value={log?.value ?? 0} target={habit.target} unit={habit.unit} name={habit.name} onChange={(value) => onEntry({ value })} />
        )}

        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`More for ${habit.name}`} />}
          >
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem disabled={restLeft === 0 && log?.status !== "rest"} onClick={() => onMark("rest")}>
              Rest day <span className="ml-auto text-xs text-muted-foreground">{restLeft} left this month</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onMark("missed")}>Mark as missed</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={!log} onClick={onClear}>
              Clear this day
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}

/** Five chips. Each tap moves a prayer along: not marked → on time → late → missed → not marked. */
function PrayerChips({ detail, onChange }: { detail: PrayerDetail; onChange: (detail: PrayerDetail) => void }) {
  return (
    <div className="flex gap-1" role="group" aria-label="Prayers">
      {PRAYERS.map((p) => {
        const mark = detail[p.key];
        const next = NEXT_MARK[mark ?? "none"];
        return (
          <button
            key={p.key}
            type="button"
            title={`${p.label}: ${mark ? MARK_LABEL[mark] : "not marked"}`}
            aria-label={`${p.label}: ${mark ? MARK_LABEL[mark] : "not marked"}. Tap for ${next ? MARK_LABEL[next] : "not marked"}`}
            onClick={() => {
              const updated: PrayerDetail = { ...detail };
              if (next) updated[p.key as PrayerKey] = next;
              else delete updated[p.key as PrayerKey];
              onChange(updated);
            }}
            className={cn(
              "flex size-9 flex-col items-center justify-center rounded-xl border text-[11px] leading-none font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              !mark && "border-dashed text-muted-foreground hover:bg-muted",
              mark === "on_time" && "border-transparent bg-status-done text-white",
              mark === "late" && "border-transparent bg-status-over text-white",
              mark === "missed" && "border-destructive/40 bg-destructive/10 text-destructive",
            )}
          >
            {p.short}
            <span className="mt-0.5 text-[8px] font-medium opacity-80">{mark === "on_time" ? "✓" : mark === "late" ? "late" : mark === "missed" ? "×" : ""}</span>
          </button>
        );
      })}
    </div>
  );
}

function CheckToggle({ done, name, onChange }: { done: boolean; name: string; onChange: (done: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={done ? `${name}: done. Tap to undo` : `Mark ${name} as done`}
      onClick={() => onChange(!done)}
      className={cn(
        "flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        done ? "border-transparent bg-status-done text-white" : "border-dashed text-muted-foreground hover:bg-muted",
      )}
    >
      <CheckIcon className="size-4" strokeWidth={2.5} />
      {done ? "Done" : "Mark done"}
    </button>
  );
}

function AvoidToggle({ value, name, onChange }: { value: boolean | undefined; name: string; onChange: (clean: boolean) => void }) {
  return (
    <div className="flex rounded-xl border p-0.5" role="group" aria-label={name}>
      <button
        type="button"
        aria-pressed={value === true}
        onClick={() => onChange(true)}
        className={cn(
          "flex h-8 items-center gap-1 rounded-[10px] px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          value === true ? "bg-status-done text-white" : "text-muted-foreground hover:bg-muted",
        )}
      >
        <CheckIcon className="size-3.5" strokeWidth={2.5} /> Clean
      </button>
      <button
        type="button"
        aria-pressed={value === false}
        onClick={() => onChange(false)}
        className={cn(
          "flex h-8 items-center gap-1 rounded-[10px] px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          value === false ? "bg-destructive/12 text-destructive" : "text-muted-foreground hover:bg-muted",
        )}
      >
        <XIcon className="size-3.5" strokeWidth={2.5} /> Slipped
      </button>
    </div>
  );
}

function Stepper({
  value,
  target,
  unit,
  name,
  onChange,
}: {
  value: number;
  target: number;
  unit: string | null;
  name: string;
  onChange: (value: number) => void;
}) {
  const step = target >= 60 ? 10 : target >= 20 ? 5 : 1;
  const reached = value >= target;
  return (
    <div className="flex items-center gap-1" role="group" aria-label={name}>
      <Button variant="outline" size="icon-sm" className="size-8 rounded-lg" disabled={value <= 0} onClick={() => onChange(Math.max(0, value - step))} aria-label={`Less ${name}`}>
        <MinusIcon />
      </Button>
      <span
        className={cn(
          "min-w-20 rounded-lg px-2 py-1 text-center text-xs font-semibold tabular-nums",
          reached ? "bg-status-done text-white" : value > 0 ? "bg-status-over/15 text-foreground" : "text-muted-foreground",
        )}
        aria-live="polite"
      >
        {value} / {target}
        {unit ? ` ${unit}` : ""}
      </span>
      <Button variant="outline" size="icon-sm" className="size-8 rounded-lg" onClick={() => onChange(value + step)} aria-label={`More ${name}`}>
        <PlusIcon />
      </Button>
    </div>
  );
}
