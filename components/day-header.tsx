"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { ChevronLeftIcon, ChevronRightIcon, TrophyIcon } from "lucide-react";
import { useElapsed } from "@/hooks/use-elapsed";
import { useNow, useTimer } from "@/components/timer-provider";
import { ActualIcon, TodayIcon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { TZ, addDays, formatDate, formatDayLabel } from "@/lib/dates";
import { formatDuration } from "@/lib/time";
import { cn } from "@/lib/utils";
import { LiveDot } from "@/components/live-clock";
import type { AllTime } from "@/lib/data";

type Props = {
  date: string;
  today: string;
  trackedSeconds: number;
  runningSince: string | null;
  runningCountedSeconds: number;
  /** Lifetime totals; shown on Today only. */
  allTime?: AllTime;
};

function greeting(hour: number) {
  if (hour < 5) return "Working late";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DayHeader({ date, today, trackedSeconds, runningSince, runningCountedSeconds, allTime }: Props) {
  const router = useRouter();
  const now = useNow();
  // Swap the server's snapshot of the running session for a live value.
  const live = useElapsed(runningSince);
  const tracked = runningSince ? trackedSeconds - runningCountedSeconds + live : trackedSeconds;
  const hrefFor = (d: string) => (d === today ? "/" : `/?date=${d}`);
  const isToday = date === today;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-center">
      <div className="flex items-start gap-3.5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-primary/5 text-primary ring-1 ring-primary/15">
          <TodayIcon className="size-6.5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">
            {isToday ? `${greeting(Number(formatInTimeZone(now, TZ, "H")))} · ` : ""}
            {formatDate(date, "EEEE, d MMMM yyyy")}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{formatDayLabel(date, today)}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Link
              href={hrefFor(addDays(date, -1))}
              className={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-9 rounded-xl")}
              aria-label="Previous day"
            >
              <ChevronLeftIcon />
            </Link>
            <Link
              href={hrefFor(addDays(date, 1))}
              className={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-9 rounded-xl")}
              aria-label="Next day"
            >
              <ChevronRightIcon />
            </Link>
            {!isToday && (
              <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "h-9 rounded-xl px-3")}>
                Back to today
              </Link>
            )}
            <DatePicker
              value={date}
              onChange={(d) => router.push(hrefFor(d))}
              size="sm"
              className="w-auto min-w-48"
            />
          </div>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:flex">
        <ProgressSummary trackedMinutes={tracked / 60} running={Boolean(runningSince)} isToday={isToday} />
        {allTime && <AllTimeCard allTime={allTime} />}
      </div>
    </div>
  );
}

/** Every minute ever tracked, live while a timer runs. */
function AllTimeCard({ allTime }: { allTime: AllTime }) {
  const { running, frozen } = useTimer();
  const justStopped = Object.values(frozen).reduce((a, b) => a + b, 0);
  const base = allTime.closedSeconds + justStopped;
  const avg = allTime.activeDays ? allTime.closedSeconds / allTime.activeDays : 0;

  return (
    <div className="flex items-center gap-4 rounded-3xl border bg-gradient-to-br from-card via-card to-status-done/[0.08] p-4 pr-6 shadow-sm transition-shadow duration-300 hover:shadow-md lg:min-w-72">
      <div className="relative flex size-16 shrink-0 items-center justify-center" aria-hidden="true">
        <span className="absolute inset-0 rounded-full bg-status-done/12 ring-1 ring-status-done/20" />
        <TrophyIcon className="relative size-7 text-status-done" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">All time</p>
        <p className="text-3xl leading-tight font-bold tracking-tight tabular-nums">
          {running ? <LiveTotal base={base} startedAt={running.startedAt} /> : formatHoursMinutes(base)}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground tabular-nums">
          {allTime.since
            ? `${allTime.activeDays} ${allTime.activeDays === 1 ? "day" : "days"} · ${formatHoursMinutes(avg)} avg · since ${formatDate(allTime.since, "d MMM yyyy")}`
            : "Nothing tracked yet"}
        </p>
      </div>
    </div>
  );
}

function LiveTotal({ base, startedAt }: { base: number; startedAt: string }) {
  const live = useElapsed(startedAt);
  return <>{formatHoursMinutes(base + live)}</>;
}

/** 90061 s → "25h 1m"; under an hour → "45m". */
function formatHoursMinutes(seconds: number) {
  const m = Math.floor(seconds / 60);
  const h = Math.floor(m / 60);
  return h ? `${h.toLocaleString()}h ${m % 60}m` : `${m}m`;
}

/**
 * Time actually spent on this day. No "planned" here: a task's estimate covers the
 * whole task, which can take several days, so it isn't a goal for one day.
 */
function ProgressSummary({ trackedMinutes, running, isToday }: { trackedMinutes: number; running: boolean; isToday: boolean }) {
  return (
    <div className="sheen flex items-center gap-4 rounded-3xl border bg-gradient-to-br from-card via-card to-primary/[0.08] p-4 pr-6 shadow-sm transition-shadow duration-300 hover:shadow-md lg:min-w-72">
      <div className="relative flex size-16 shrink-0 items-center justify-center" aria-hidden="true">
        <span className="absolute inset-0 rounded-full bg-primary/10 ring-1 ring-primary/15" />
        {running && <span className="spin-slow absolute inset-0 rounded-full border-[3px] border-transparent border-t-primary border-r-primary/40" />}
        <ActualIcon className="relative size-7 text-primary" />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{isToday ? "Studied today" : "Studied this day"}</p>
        <p className="text-3xl leading-tight font-bold tracking-tight tabular-nums">{formatDuration(trackedMinutes * 60)}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
          {running ? (
            <>
              <LiveDot seconds={trackedMinutes * 60} /> Timer running
            </>
          ) : trackedMinutes >= 1 ? (
            "All sessions, any task"
          ) : (
            "No time tracked yet"
          )}
        </p>
      </div>
    </div>
  );
}
