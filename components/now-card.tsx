"use client";

import { useEffect, useRef } from "react";
import { CheckIcon, PauseIcon, PlayIcon } from "lucide-react";
import { useTimer } from "@/components/timer-provider";
import { useTimerActions } from "@/hooks/use-timer-actions";
import { useElapsed, useRunningTodaySeconds } from "@/hooks/use-elapsed";
import { ActualIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { formatTime } from "@/lib/dates";
import { formatMinutes } from "@/lib/time";
import { cn } from "@/lib/utils";

export type NowTask = {
  id: string;
  title: string;
  estimated_minutes: number;
  categoryName: string | null;
  categoryColor: string | null;
  /** All finished sessions, any day. */
  trackedSeconds: number;
  /** Finished sessions today. */
  todaySeconds: number;
  /** When it was last worked on (ms; 0 = never). Newest first. */
  lastWorked: number;
};

/**
 * Today's "what am I on right now": the running task with a live clock (today only)
 * and Pause / Done, or the In Progress tasks ready to resume. While this card is on
 * the page, the floating timer bar is hidden so the timer is never shown twice.
 */
export function NowCard({ tasks, index = 0 }: { tasks: NowTask[]; index?: number }) {
  const { running, setDocked } = useTimer();
  const isRunning = Boolean(running);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDocked(true);
    return () => setDocked(false);
  }, [setDocked]);

  return (
    <div
      ref={ref}
      style={{ "--i": index } as React.CSSProperties}
      className={cn(
        "enter lift relative flex flex-col overflow-hidden rounded-3xl border p-4 shadow-xs md:p-5",
        running ? "sheen border-primary/30 bg-gradient-to-br from-primary/[0.12] via-card to-card" : "bg-card",
      )}
    >
      <div key={isRunning ? "running" : "resume"} className="flex flex-1 flex-col animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
        {running ? <Running /> : <Resume tasks={tasks} />}
      </div>
    </div>
  );
}

function Running() {
  const { running } = useTimer();
  const { pause, complete } = useTimerActions();
  const today = useRunningTodaySeconds();
  const session = useElapsed(running?.startedAt);
  if (!running) return null;
  const total = running.previousSeconds + session;

  return (
    <>
      <div className="flex items-center gap-2 text-sm font-medium">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary/12 text-primary">
          <span className="size-2.5 rounded-full bg-status-progress" aria-hidden="true" />
        </span>
        Now studying
        <span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">Since {formatTime(running.startedAt)}</span>
      </div>

      <p className="mt-3 line-clamp-2 font-semibold" title={running.task.title}>
        {running.task.title}
      </p>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-4xl leading-none font-bold tracking-tight tabular-nums" aria-label={`This task today: ${formatMinutes(Math.floor(today / 60))}`}>
            {formatMinutes(Math.floor(today / 60))}
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            today · {formatMinutes(total / 60)} in total
          </p>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <Button size="icon-lg" className="size-11 rounded-full shadow-md shadow-primary/30" onClick={() => pause()} aria-label="Pause timer">
            <PauseIcon className="size-5" />
          </Button>
          <Button
            size="icon-lg"
            variant="outline"
            className="size-11 rounded-full"
            onClick={() => complete({ id: running.task.id, title: running.task.title, status: "in_progress" })}
            aria-label="Mark as done"
          >
            <CheckIcon className="size-5" />
          </Button>
        </div>
      </div>
    </>
  );
}

const MAX_PAUSED = 3;

function Resume({ tasks }: { tasks: NowTask[] }) {
  const { play } = useTimerActions();
  // At most 3 paused tasks: the ones worked on most recently.
  const shown = tasks.slice(0, MAX_PAUSED);

  return (
    <>
      <div className="flex items-center gap-2 text-sm font-medium">
        <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-foreground/75">
          <ActualIcon className="size-4" />
        </span>
        In progress
        {tasks.length > 0 && (
          <span className="ml-auto text-xs font-normal text-muted-foreground">
            {tasks.length > MAX_PAUSED ? `${MAX_PAUSED} of ${tasks.length} paused` : `${tasks.length} paused`}
          </span>
        )}
      </div>

      {shown.length === 0 ? (
        <>
          <p className="mt-4 font-medium">Nothing running</p>
          <p className="mt-1 text-sm text-muted-foreground">Press play on a task below to start. It shows here with a live clock.</p>
        </>
      ) : (
        <ul className="mt-3 grid gap-2">
          {shown.map((t) => (
            <li key={t.id} className="flex min-w-0 items-center gap-2.5 rounded-2xl border bg-background/50 p-2 pl-3 dark:bg-input/10">
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: t.categoryColor ?? "var(--status-progress)" }} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium" title={t.title}>
                  {t.title}
                </p>
                <p className="truncate text-xs text-muted-foreground tabular-nums">
                  {t.todaySeconds >= 60 ? `${formatMinutes(t.todaySeconds / 60)} today` : "Not started today"}
                  {t.categoryName ? ` · ${t.categoryName}` : ""}
                </p>
              </div>
              <Button
                size="icon-lg"
                className="size-9 shrink-0 rounded-full"
                aria-label={`Resume ${t.title}`}
                onClick={() =>
                  play({
                    id: t.id,
                    title: t.title,
                    estimated_minutes: t.estimated_minutes,
                    categoryColor: t.categoryColor,
                    previousSeconds: t.trackedSeconds,
                    todaySeconds: t.todaySeconds,
                  })
                }
              >
                <PlayIcon className="size-4 translate-x-px" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
