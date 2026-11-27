import Link from "next/link";
import { ArrowRightIcon, ArrowDownRightIcon, ArrowUpRightIcon, CheckIcon, GraduationCapIcon } from "lucide-react";
import { FlameIcon, StatsIcon } from "@/components/icons";
import type { PrepPulse as Pulse } from "@/lib/pulse";
import { STREAK_MIN_SECONDS } from "@/lib/pulse";
import { JOB_STATUS_LABEL, URGENCY_CLASS, countdownLabel, urgencyOf } from "@/lib/job-meta";
import { formatDate } from "@/lib/dates";
import { formatMinutes } from "@/lib/time";
import { cn } from "@/lib/utils";

/** Same steps as the calendar's heat scale. */
function heatBg(seconds: number) {
  if (seconds >= 5 * 3600) return "bg-heat-4";
  if (seconds >= 3 * 3600) return "bg-heat-3";
  if (seconds >= 3600) return "bg-heat-2";
  if (seconds >= 60) return "bg-heat-1";
  return "bg-muted";
}

/**
 * Today's preparation at a glance: the next exam, the study streak, and this
 * week by subject. Shown above the task board on Today.
 */
export function PrepPulse({ pulse }: { pulse: Pulse }) {
  return (
    <section aria-label="Preparation overview" className="mt-6 grid gap-3 lg:grid-cols-3">
      <ExamCard exams={pulse.exams} />
      <StreakCard streak={pulse.streak} />
      <WeekCard week={pulse.week} />
    </section>
  );
}

function Card({ index, className, children }: { index: number; className?: string; children: React.ReactNode }) {
  return (
    <div
      style={{ "--i": index } as React.CSSProperties}
      className={cn("enter lift relative flex flex-col overflow-hidden rounded-3xl border bg-card p-4 shadow-xs md:p-5", className)}
    >
      {children}
    </div>
  );
}

function CardTitle({ icon, children, action }: { icon: React.ReactNode; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-sm font-medium">
      <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-foreground/75">{icon}</span>
      {children}
      {action && <span className="ml-auto">{action}</span>}
    </div>
  );
}

// ── Next exam ─────────────────────────────────────────────────

function ExamCard({ exams }: { exams: Pulse["exams"] }) {
  const [next, ...rest] = exams;
  if (!next) {
    return (
      <Card index={0} className="border-dashed bg-card/60">
        <CardTitle icon={<GraduationCapIcon className="size-4" />}>Next exam</CardTitle>
        <p className="mt-4 font-medium">No exam date yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Add the date of your next Preli, Written or Viva to a job and a countdown appears here.
        </p>
        <Link
          href="/jobs"
          className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Open Jobs <ArrowRightIcon className="size-4" />
        </Link>
      </Card>
    );
  }

  const urgency = urgencyOf(next.daysLeft);
  const tone = URGENCY_CLASS[urgency];
  return (
    <Card index={0} className="sheen border-primary/25 bg-gradient-to-br from-primary/[0.10] via-card to-card">
      <CardTitle
        icon={<GraduationCapIcon className="size-4" />}
        action={
          <Link href="/jobs" className="inline-flex items-center gap-1 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
            All jobs <ArrowRightIcon className="size-3.5" />
          </Link>
        }
      >
        Next exam
      </CardTitle>

      <div className="mt-4 flex items-end gap-4">
        <div className="text-center" aria-label={`${countdownLabel(next.daysLeft)}`}>
          {next.daysLeft === 0 ? (
            <p className={cn("text-4xl leading-none font-bold tracking-tight", tone.text)}>Today</p>
          ) : (
            <>
              <p className={cn("text-5xl leading-none font-bold tracking-tight tabular-nums", tone.text)}>{next.daysLeft}</p>
              <p className="mt-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">{next.daysLeft === 1 ? "day left" : "days left"}</p>
            </>
          )}
        </div>
        <div className="min-w-0 flex-1 pb-0.5">
          <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold", tone.chip)}>
            {JOB_STATUS_LABEL[next.status]} exam
          </span>
          <p className="mt-1 truncate font-semibold" title={next.title}>
            {next.title}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {next.organization} · {formatDate(next.exam_date!, "EEE, d MMM")}
          </p>
        </div>
      </div>

      {rest.length > 0 && (
        <ul className="mt-4 grid gap-1.5 border-t pt-3">
          {rest.map((e) => (
            <li key={e.id} className="flex items-center gap-2 text-xs">
              <span className={cn("size-1.5 shrink-0 rounded-full", URGENCY_CLASS[urgencyOf(e.daysLeft)].bar)} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">
                <span className="font-medium">{JOB_STATUS_LABEL[e.status]}</span>
                <span className="text-muted-foreground"> · {e.organization}</span>
              </span>
              <span className="shrink-0 text-muted-foreground tabular-nums">{countdownLabel(e.daysLeft)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ── Streak ────────────────────────────────────────────────────

function StreakCard({ streak }: { streak: Pulse["streak"] }) {
  const remaining = Math.max(0, STREAK_MIN_SECONDS - streak.todaySeconds) / 60;
  const message = streak.todayCounts
    ? "Today counts. Nice work."
    : streak.current > 0
      ? `${formatMinutes(remaining)} more today makes it ${streak.current + 1}.`
      : "Study 30 minutes today to start a streak.";

  return (
    <Card index={1}>
      <CardTitle
        icon={<FlameIcon className={cn("size-4", streak.current > 0 && "text-status-over")} />}
        action={<span className="text-xs text-muted-foreground tabular-nums">Best {streak.best}</span>}
      >
        Study streak
      </CardTitle>

      <div className="mt-4 flex items-baseline gap-2">
        <span className="text-5xl leading-none font-bold tracking-tight tabular-nums">{streak.current}</span>
        <span className="text-sm text-muted-foreground">{streak.current === 1 ? "day" : "days"} in a row</span>
      </div>
      <p className={cn("mt-2 flex items-center gap-1.5 text-xs", streak.todayCounts ? "text-status-done" : "text-muted-foreground")}>
        {streak.todayCounts && <CheckIcon className="size-3.5" aria-hidden="true" />}
        {message}
      </p>

      <div className="mt-auto pt-4">
        <ol className="grid grid-cols-14 gap-1" aria-label="Last 14 days">
          {streak.recent.map((d, i) => (
            <li
              key={d.date}
              title={`${formatDate(d.date, "EEE d MMM")}: ${d.seconds >= 60 ? formatMinutes(d.seconds / 60) : "no study"}`}
              style={{ "--i": i } as React.CSSProperties}
              className={cn(
                "enter-pop aspect-square rounded-[5px]",
                heatBg(d.seconds),
                i === 13 && "ring-2 ring-primary/40 ring-offset-1 ring-offset-card",
              )}
            >
              <span className="sr-only">
                {formatDate(d.date, "EEE d MMM")}: {d.seconds >= 60 ? formatMinutes(d.seconds / 60) : "no study"}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
          <span>2 weeks ago</span>
          <span>Today</span>
        </p>
      </div>
    </Card>
  );
}

// ── This week ─────────────────────────────────────────────────

function WeekCard({ week }: { week: Pulse["week"] }) {
  const max = Math.max(...week.days.map((d) => d.seconds), 3600);
  const change = week.lastWeekSeconds > 0 ? week.totalSeconds / week.lastWeekSeconds - 1 : null;
  const pct = change === null ? null : Math.round(change * 100);
  const top = week.subjects.slice(0, 3);
  const extra = week.subjects.length - top.length;

  return (
    <Card index={2}>
      <CardTitle
        icon={<StatsIcon className="size-4" />}
        action={
          <Link href="/stats" className="inline-flex items-center gap-1 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
            Stats <ArrowRightIcon className="size-3.5" />
          </Link>
        }
      >
        This week
      </CardTitle>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-3xl leading-none font-bold tracking-tight tabular-nums">{formatMinutes(week.totalSeconds / 60)}</p>
          <p className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
            {pct === null ? (
              "First week tracked"
            ) : (
              <>
                {pct >= 0 ? (
                  <ArrowUpRightIcon className="size-3.5 text-status-done" aria-hidden="true" />
                ) : (
                  <ArrowDownRightIcon className="size-3.5 text-status-over" aria-hidden="true" />
                )}
                <span className={cn("font-medium tabular-nums", pct >= 0 ? "text-status-done" : "text-foreground")}>
                  {pct > 0 ? "+" : ""}
                  {pct}%
                </span>
                vs last week so far
              </>
            )}
          </p>
        </div>
        <div className="flex h-14 items-end gap-1" aria-hidden="true">
          {week.days.map((d, i) => (
            <div key={d.date} className="flex flex-col items-center gap-1">
              <div className="flex h-10 w-3.5 items-end overflow-hidden rounded-full bg-muted sm:w-4">
                <div
                  style={{ height: `${Math.max(d.seconds ? 8 : 0, (d.seconds / max) * 100)}%`, "--i": i } as React.CSSProperties}
                  className={cn("bar-grow w-full rounded-full", d.isToday ? "bg-primary" : "bg-heat-3")}
                />
              </div>
              <span className={cn("text-[10px] leading-none", d.isToday ? "font-bold text-primary" : "text-muted-foreground", d.isFuture && "opacity-50")}>
                {d.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-auto pt-4">
        {top.length === 0 ? (
          <p className="text-xs text-muted-foreground">No study logged this week yet. Press play on a task to start.</p>
        ) : (
          <ul className="grid gap-2">
            {top.map((s) => {
              const share = week.totalSeconds ? s.seconds / week.totalSeconds : 0;
              return (
                <li key={s.id} className="grid gap-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: s.color ?? "var(--status-todo)" }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate font-medium">{s.name}</span>
                    <span className="text-muted-foreground tabular-nums">{formatMinutes(s.seconds / 60)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <div
                      className="bar-grow-x h-full rounded-full"
                      style={{ width: `${Math.max(3, share * 100)}%`, backgroundColor: s.color ?? "var(--status-todo)" }}
                    />
                  </div>
                </li>
              );
            })}
            {extra > 0 && <li className="text-[11px] text-muted-foreground">+{extra} more {extra === 1 ? "subject" : "subjects"}</li>}
          </ul>
        )}
      </div>
    </Card>
  );
}

