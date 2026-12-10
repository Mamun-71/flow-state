"use client";

import { startTransition, useOptimistic } from "react";
import { CheckIcon, MoreHorizontalIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { logHabit, type HabitLogInput } from "@/actions/habits";
import { FlameIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { REST_DAYS_PER_MONTH, doneUnits, isScheduled, statusFor, type UnitDetail } from "@/lib/habit-rules";
import { readableOn } from "@/lib/colors";
import type { HabitView } from "@/lib/habits";
import type { HabitStatus } from "@/lib/database.types";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";

type DayLog = { status: HabitStatus; value: number; detail: UnitDetail } | null;
type Change = { habitId: string; log: DayLog };
type Entry = { done?: number[]; checked?: boolean; clean?: boolean };

const FALLBACK = "#2a78d6";

function logOf(habit: HabitView, day: string): DayLog {
  const l = habit.logs[day];
  return l ? { status: l.status, value: l.value, detail: (l.detail ?? {}) as UnitDetail } : null;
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

  /** Save an entry, working out its status the same way the server does. */
  function saveEntry(habit: HabitView, entry: Entry) {
    save(habit, entry, statusFor(habit.kind, habit.units?.length ?? 0, entry));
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
          onClear={() => save(habit, {}, null)}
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
  onEntry: (entry: Entry) => void;
  onMark: (mark: "rest" | "missed") => void;
  onClear: () => void;
}) {
  const scheduled = isScheduled(habit.days, day);
  const restLeft = Math.max(0, REST_DAYS_PER_MONTH - habit.stats.restUsedThisMonth);
  const color = habit.color ?? FALLBACK;
  const streak = habit.stats.current;
  const kept = log?.status === "kept";

  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border bg-card px-3 py-2.5 transition-colors md:px-4",
        !scheduled && !log && "opacity-60",
      )}
      // The habit's own colour tints the row once it's kept.
      style={kept ? { borderColor: `color-mix(in oklab, ${color} 40%, transparent)`, backgroundColor: `color-mix(in oklab, ${color} 7%, var(--card))` } : undefined}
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
              {!compact && <span className="tabular-nums">{habit.stats.keptDays} kept in total</span>}
            </>
          )}
        </p>
      </div>

      <div className="flex items-center gap-1.5">
        {log?.status === "rest" ? (
          <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground">Rest day</span>
        ) : habit.kind === "units" ? (
          <UnitChips
            units={habit.units ?? []}
            done={doneUnits(log?.detail, habit.units?.length ?? 0)}
            color={color}
            name={habit.name}
            onChange={(done) => onEntry({ done })}
          />
        ) : habit.kind === "avoid" ? (
          <AvoidToggle value={log ? log.status === "kept" : undefined} name={habit.name} color={color} onChange={(clean) => onEntry({ clean })} />
        ) : (
          <CheckToggle done={kept} name={habit.name} color={color} onChange={(checked) => onEntry({ checked })} />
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

/** One chip per unit (Fajr … Isha, or 1 … 8). Tap to mark it done, tap again to undo. */
function UnitChips({ units, done, color, name, onChange }: { units: string[]; done: number[]; color: string; name: string; onChange: (done: number[]) => void }) {
  const ink = readableOn(color);
  // Full names when they're all short ("Read", "Walk"); otherwise first letters (F D A M I) or numbers.
  const short = units.length > 6 || units.some((u) => u.length > 4);
  return (
    <div className={cn("flex flex-wrap", units.length > 6 ? "gap-0.5" : "gap-1")} role="group" aria-label={`${name}: ${done.length} of ${units.length} done`}>
      {units.map((u, i) => {
        const on = done.includes(i);
        const label = !short ? u : /^\d+$/.test(u) ? u : u.slice(0, 1).toUpperCase();
        return (
          <button
            key={i}
            type="button"
            aria-pressed={on}
            title={`${u}: ${on ? "done" : "not done"}`}
            aria-label={`${u}: ${on ? "done. Tap to undo" : "not done. Tap to mark done"}`}
            onClick={() => onChange(on ? done.filter((d) => d !== i) : [...done, i])}
            className={cn(
              "flex items-center justify-center rounded-xl border px-1.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              units.length > 6 ? "h-8 min-w-7 rounded-lg px-1" : "h-9 min-w-9",
              !on && "border-dashed text-muted-foreground hover:bg-muted",
            )}
            style={on ? { backgroundColor: color, borderColor: color, color: ink } : undefined}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

function CheckToggle({ done, name, color, onChange }: { done: boolean; name: string; color: string; onChange: (done: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={done ? `${name}: done. Tap to undo` : `Mark ${name} as done`}
      onClick={() => onChange(!done)}
      className={cn(
        "flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        !done && "border-dashed text-muted-foreground hover:bg-muted",
      )}
      style={done ? { backgroundColor: color, borderColor: color, color: readableOn(color) } : undefined}
    >
      <CheckIcon className="size-4" strokeWidth={2.5} />
      {done ? "Done" : "Mark done"}
    </button>
  );
}

function AvoidToggle({ value, name, color, onChange }: { value: boolean | undefined; name: string; color: string; onChange: (clean: boolean) => void }) {
  return (
    <div className="flex rounded-xl border p-0.5" role="group" aria-label={name}>
      <button
        type="button"
        aria-pressed={value === true}
        onClick={() => onChange(true)}
        className={cn(
          "flex h-8 items-center gap-1 rounded-[10px] px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          value !== true && "text-muted-foreground hover:bg-muted",
        )}
        style={value === true ? { backgroundColor: color, color: readableOn(color) } : undefined}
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
