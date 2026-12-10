"use client";

import Link from "next/link";
import { useLiveTotals, useTimer } from "@/components/timer-provider";
import { LiveDot } from "@/components/live-clock";
import type { PrepPulse } from "@/lib/pulse";
import { STREAK_MIN_SECONDS } from "@/lib/streak";
import { formatDate } from "@/lib/dates";
import { formatDuration, formatMinutes } from "@/lib/time";
import { cn } from "@/lib/utils";

const hm = (seconds: number) => (seconds < 60 ? "0m" : formatMinutes(Math.floor(seconds / 60)));

/** Same steps as the calendar's heat scale. */
function heatBg(seconds: number) {
  if (seconds >= 5 * 3600) return "bg-heat-4";
  if (seconds >= 3 * 3600) return "bg-heat-3";
  if (seconds >= 3600) return "bg-heat-2";
  if (seconds >= 60) return "bg-heat-1";
  return "bg-muted";
}

/**
 * Today's ledger: one band, four entries. Every number comes from the shared clock,
 * so they all move together while a timer runs, with no reload.
 */
export function TodayLedger({ streak, week }: PrepPulse) {
  const live = useLiveTotals();
  const { running } = useTimer();

  // The server's streak stops at the last full day; today joins it once it passes the minimum.
  const todayCounts = live.today >= STREAK_MIN_SECONDS;
  const current = streak.todayCounts || !todayCounts ? streak.current : streak.current + 1;
  const best = Math.max(streak.best, current);
  const remaining = Math.max(0, STREAK_MIN_SECONDS - live.today);
  const recent = streak.recent.map((d, i) => (i === streak.recent.length - 1 ? { ...d, seconds: live.today } : d));

  const days = week.days.map((d) => (d.isToday ? { ...d, seconds: live.today } : d));
  const max = Math.max(...days.map((d) => d.seconds), 3600);
  const pct = week.lastWeekSeconds > 0 ? Math.round((live.week / week.lastWeekSeconds - 1) * 100) : null;

  return (
    <section
      aria-label="Today in numbers"
      className="mt-6 grid grid-cols-2 overflow-hidden rounded-3xl border bg-card lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]"
    >
      {/* Studied today: the page's headline, with seconds */}
      <div className="col-span-2 flex flex-col p-5 md:p-6 lg:col-span-1">
        <p className="text-sm text-muted-foreground">Studied today</p>
        <p className="mt-2 font-heading text-5xl leading-none font-semibold tracking-[-0.04em] whitespace-nowrap tabular-nums md:text-6xl lg:text-5xl 2xl:text-6xl">{formatDuration(live.today)}</p>
        <p className="mt-auto flex items-center gap-1.5 pt-4 text-xs text-muted-foreground">
          {running ? (
            <>
              <LiveDot seconds={live.today} /> Timer running
            </>
          ) : live.today >= 60 ? (
            "All tasks, all sessions"
          ) : (
            "Press play on a task to start the clock"
          )}
        </p>
      </div>

      <Entry label="This week" value={hm(live.week)}>
        <p className="text-xs text-muted-foreground tabular-nums">
          {pct === null ? "First week tracked" : pct === 0 ? "Same as last week so far" : `${Math.abs(pct)}% ${pct > 0 ? "more" : "less"} than last week so far`}
        </p>
        <ol className="mt-auto flex h-12 items-end gap-1 pt-3" aria-label="Each day this week">
          {days.map((d) => (
            <li key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${formatDate(d.date, "EEE d MMM")}: ${hm(d.seconds)}`}>
              <span
                className={cn("w-full max-w-4 rounded-t-[4px]", d.isToday ? "bg-primary" : "bg-primary/35", d.isFuture && "bg-muted")}
                style={{ height: `${d.isFuture ? 6 : Math.max(d.seconds ? 8 : 4, (d.seconds / max) * 100)}%` }}
              />
              <span className={cn("text-[10px] leading-none text-muted-foreground", d.isToday && "font-semibold text-foreground")}>{d.label}</span>
              <span className="sr-only">
                {formatDate(d.date, "EEEE")}: {hm(d.seconds)}
              </span>
            </li>
          ))}
        </ol>
      </Entry>

      <Entry className="border-l" label="Streak" value={`${current} ${current === 1 ? "day" : "days"}`}>
        <p className={cn("text-xs tabular-nums", todayCounts ? "text-status-done" : "text-muted-foreground")}>
          {todayCounts ? "Today counts" : current > 0 ? `${hm(remaining)} more keeps it going` : `Study ${hm(STREAK_MIN_SECONDS)} to start one`}
          <span className="text-muted-foreground">{`, best ${best}`}</span>
        </p>
        <ol className="mt-auto grid grid-cols-14 gap-[3px] pt-3" aria-label="Last 14 days">
          {recent.map((d, i) => (
            <li
              key={d.date}
              title={`${formatDate(d.date, "EEE d MMM")}: ${d.seconds >= 60 ? hm(d.seconds) : "no study"}`}
              className={cn("aspect-square rounded-[3px]", heatBg(d.seconds), i === recent.length - 1 && "ring-2 ring-primary/50 ring-offset-1 ring-offset-card")}
            >
              <span className="sr-only">
                {formatDate(d.date, "EEE d MMM")}: {d.seconds >= 60 ? hm(d.seconds) : "no study"}
              </span>
            </li>
          ))}
        </ol>
      </Entry>

      <Entry className="col-span-2 lg:col-span-1" label="All time" value={hm(live.all)}>
        <p className="text-xs text-muted-foreground tabular-nums">
          {live.since ? `${live.activeDays} study days since ${formatDate(live.since, "d MMM yyyy")}` : "Nothing tracked yet"}
        </p>
        <Link
          href="/stats"
          className="mt-auto inline-flex items-center gap-1 self-start rounded-md pt-3 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          See statistics
        </Link>
      </Entry>
    </section>
  );
}

function Entry({ label, value, className, children }: { label: string; value: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col border-t p-4 sm:p-5 md:p-6 lg:border-t-0 lg:border-l", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 mb-1 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{value}</p>
      {children}
    </div>
  );
}
