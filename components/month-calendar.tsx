import { Fragment } from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { CalendarIcon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { addMonths, type CalendarDay, type MonthCalendar } from "@/lib/calendar";
import { formatDate } from "@/lib/dates";
import { formatMinutesLong } from "@/lib/time";
import { cn } from "@/lib/utils";

/** Weeks start on Friday. */
const WEEKDAYS = ["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"];
const FIRST_WEEKDAY = 5; // getUTCDay() of Friday

/**
 * Five steps of green (the contribution-graph scale). Light mode: more time, darker
 * green. Dark mode: more time, brighter green. Colors live in globals.css (--heat-*).
 */
const LEVELS = [
  { min: 0, className: "bg-card", label: "No time" },
  { min: 60, className: "border-black/5 bg-heat-1 text-heat-1-foreground dark:border-white/5", label: "Under 1h" },
  { min: 3600, className: "border-black/5 bg-heat-2 text-heat-2-foreground dark:border-white/5", label: "1–3h" },
  { min: 3 * 3600, className: "border-black/5 bg-heat-3 text-heat-3-foreground dark:border-white/10", label: "3–5h" },
  { min: 5 * 3600, className: "border-black/10 bg-heat-4 text-heat-4-foreground dark:border-white/15 dark:shadow-[0_0_18px_-6px_var(--heat-4)]", label: "5h+" },
];

function levelFor(seconds: number) {
  let level = LEVELS[0];
  for (const l of LEVELS) if (seconds >= l.min) level = l;
  return level;
}

/** The month view: summary tiles and a Friday-first grid of days. */
export function MonthCalendarView({ cal, today }: { cal: MonthCalendar; today: string }) {
  const thisMonth = today.slice(0, 7);
  const month = cal.month;

  // Friday-first grid: blanks before the 1st and after the last day.
  const lead = (new Date(`${cal.firstDay}T00:00:00Z`).getUTCDay() - FIRST_WEEKDAY + 7) % 7;
  const trail = (7 - ((lead + cal.days.length) % 7)) % 7;
  const cells: (CalendarDay | null)[] = [...Array.from({ length: lead }, () => null), ...cal.days, ...Array.from({ length: trail }, () => null)];
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  const average = cal.elapsedDays ? cal.totalActualSeconds / cal.elapsedDays : 0;
  const planRatio = cal.totalPlannedMinutes ? cal.totalActualSeconds / 60 / cal.totalPlannedMinutes : null;

  return (
    <div className="grid gap-6">
      <PageHeader
        icon={<CalendarIcon className="size-6.5" />}
        description="Your study time, day by day"
        title={formatDate(cal.firstDay, "MMMM yyyy")}
        actions={
          <nav aria-label="Month" className="flex items-center gap-1.5">
            <Link
              href={`/calendar?month=${addMonths(month, -1)}`}
              className={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-10 rounded-xl")}
              aria-label="Previous month"
            >
              <ChevronLeftIcon />
            </Link>
            {month !== thisMonth && (
              <Link href="/calendar" className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-xl px-3.5")}>
                This month
              </Link>
            )}
            <Link
              href={`/calendar?month=${addMonths(month, 1)}`}
              className={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-10 rounded-xl")}
              aria-label="Next month"
            >
              <ChevronRightIcon />
            </Link>
          </nav>
        }
      />

      {/* The month's ledger */}
      <section aria-label="Month summary" className="grid grid-cols-2 overflow-hidden rounded-3xl border bg-card lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <div className="col-span-2 p-5 md:p-6 lg:col-span-1">
          <p className="text-sm text-muted-foreground">Studied this month</p>
          <p className="mt-2 font-heading text-5xl leading-none font-semibold tracking-[-0.04em] tabular-nums">{hm(cal.totalActualSeconds)}</p>
          <p className="mt-3 text-xs text-muted-foreground tabular-nums">
            {planRatio === null ? "Nothing planned this month" : `${Math.round(planRatio * 100)}% of the ${hm(cal.totalPlannedMinutes * 60)} you planned`}
          </p>
        </div>
        <Entry label="Daily average" value={hm(average)}>
          {cal.elapsedDays ? `Over ${cal.elapsedDays} ${cal.elapsedDays === 1 ? "day" : "days"} so far` : "The month hasn't started"}
        </Entry>
        <Entry label="Study days" value={`${cal.activeDays} of ${cal.elapsedDays || cal.days.length}`} className="border-l">
          {cal.tasksDone} {cal.tasksDone === 1 ? "task" : "tasks"} finished
        </Entry>
        <Entry label="Best day" value={cal.bestDay ? hm(cal.bestDay.actualSeconds) : "–"} className="col-span-2 lg:col-span-1">
          {cal.bestDay ? formatDate(cal.bestDay.date, "EEEE, d MMM") : "No time tracked yet"}
        </Entry>
      </section>

      <section aria-label={`${formatDate(cal.firstDay, "MMMM yyyy")} days`} className="rounded-3xl border bg-card p-2 sm:p-4">
        <div className="grid grid-cols-7 gap-1 sm:gap-2 lg:grid-cols-[repeat(7,minmax(0,1fr))_5.5rem]" aria-hidden="true">
          {WEEKDAYS.map((d) => (
            <div key={d} className="pb-1 text-center text-xs font-medium text-muted-foreground">
              <span className="sm:hidden">{d.charAt(0)}</span>
              <span className="hidden sm:inline">{d}</span>
            </div>
          ))}
          <div className="hidden pb-1 text-right text-xs font-medium text-muted-foreground lg:block">Week</div>
        </div>
        <div className="grid grid-cols-7 gap-1 sm:gap-2 lg:grid-cols-[repeat(7,minmax(0,1fr))_5.5rem]">
          {weeks.map((week, w) => (
            <Fragment key={w}>
              {week.map((day, i) => (day ? <DayCell key={day.date} day={day} today={today} /> : <div key={`blank-${w}-${i}`} aria-hidden="true" />))}
              <WeekTotal days={week} />
            </Fragment>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 px-1 text-xs text-muted-foreground">
          <span className="mr-auto">Time studied each day. Select a day to open it.</span>
          <span>Less</span>
          {LEVELS.map((l) => (
            <span key={l.label} className="inline-flex items-center gap-1.5">
              <span className={cn("size-3.5 rounded-[5px] border border-border/70", l.className)} aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{l.label}</span>
            </span>
          ))}
          <span>More</span>
        </div>
      </section>
    </div>
  );
}

const hm = (seconds: number) => (seconds < 60 ? "0m" : formatMinutesLong(Math.floor(seconds / 60)));

function Entry({ label, value, className, children }: { label: string; value: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col border-t p-4 sm:p-5 md:p-6 lg:border-t-0 lg:border-l", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground tabular-nums">{children}</p>
    </div>
  );
}

/** The end of each row on wide screens: that week's total. */
function WeekTotal({ days }: { days: (CalendarDay | null)[] }) {
  const seconds = days.reduce((a, d) => a + (d?.actualSeconds ?? 0), 0);
  return (
    <div className="hidden flex-col items-end justify-end rounded-2xl px-2 pb-2.5 lg:flex">
      <span className="text-sm font-semibold tabular-nums">{seconds >= 60 ? hm(seconds) : "–"}</span>
      <span className="sr-only">studied this week</span>
    </div>
  );
}

/** One day: its date, the time spent, and how many tasks were finished. */
function DayCell({ day, today }: { day: CalendarDay; today: string }) {
  const isToday = day.date === today;
  const isFuture = day.date > today;
  const level = levelFor(day.actualSeconds);
  const hasTime = day.actualSeconds >= 60;
  const label = `${formatDate(day.date, "EEEE d MMMM")}: ${hasTime ? formatMinutesLong(day.actualSeconds / 60) : "no time"} spent${day.tasksDone ? `, ${day.tasksDone} ${day.tasksDone === 1 ? "task" : "tasks"} finished` : ""}`;

  return (
    <Link
      href={day.date === today ? "/" : `/?date=${day.date}`}
      aria-label={label}
      title={label}
      className={cn(
        "group relative flex aspect-square flex-col rounded-xl border border-border/60 p-1.5 transition-colors outline-none sm:aspect-auto sm:min-h-24 sm:rounded-2xl sm:p-2.5",
        "hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50",
        level.className,
        isFuture && "opacity-50",
        isToday && "border-primary ring-2 ring-primary/25",
      )}
    >
      <span
        className={cn(
          "flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums sm:size-7 sm:text-sm",
          isToday && "bg-primary text-primary-foreground",
        )}
      >
        {Number(day.date.slice(8))}
      </span>

      {hasTime && (
        <p className="mt-auto text-center text-[11px] leading-none font-semibold tabular-nums sm:text-left sm:text-base">
          <span className="sm:hidden">{(day.actualSeconds / 3600).toFixed(1)}h</span>
          <span className="hidden sm:inline">{formatMinutesLong(day.actualSeconds / 60)}</span>
        </p>
      )}
      {day.tasksDone > 0 && (
        <p className="mt-1 hidden text-xs leading-none opacity-75 sm:block">
          {day.tasksDone} done
        </p>
      )}
    </Link>
  );
}
