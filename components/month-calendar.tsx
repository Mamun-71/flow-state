import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { ActualIcon, CalendarIcon, EstimateIcon, FlameIcon, TodayIcon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { addMonths, type CalendarDay, type MonthCalendar } from "@/lib/calendar";
import { formatDate } from "@/lib/dates";
import { formatMinutes, formatMinutesLong } from "@/lib/time";
import { cn } from "@/lib/utils";

/** Weeks start on Friday. */
const WEEKDAYS = ["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"];
const FIRST_WEEKDAY = 5; // getUTCDay() of Friday

/** Five steps of green: more hours, deeper green (light → dark). */
const LEVELS = [
  { min: 0, className: "bg-card", label: "No time" },
  { min: 60, className: "border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-50", label: "Under 1h" },
  { min: 3600, className: "border-emerald-300 bg-emerald-200 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-900 dark:text-emerald-50", label: "1–3h" },
  { min: 3 * 3600, className: "border-emerald-500 bg-emerald-400 text-emerald-950 dark:border-emerald-600 dark:bg-emerald-700 dark:text-white", label: "3–5h" },
  { min: 5 * 3600, className: "border-emerald-700 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-emerald-950", label: "5h+" },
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
  const average = cal.elapsedDays ? cal.totalActualSeconds / cal.elapsedDays : 0;
  const planRatio = cal.totalPlannedMinutes ? cal.totalActualSeconds / 60 / cal.totalPlannedMinutes : null;

  return (
    <div className="grid gap-6">
      <PageHeader
        icon={<CalendarIcon className="size-6.5" />}
        eyebrow="Calendar"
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

      <section aria-label="Month summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile
          icon={<ActualIcon className="size-5" />}
          label="Total actual"
          value={formatMinutes(cal.totalActualSeconds / 60)}
          featured
        >
          {planRatio === null
            ? "Nothing planned this month"
            : `${Math.round(planRatio * 100)}% of ${formatMinutes(cal.totalPlannedMinutes)} planned`}
        </Tile>
        <Tile icon={<TodayIcon className="size-5" />} label="Daily average" value={formatMinutes(average / 60)}>
          {cal.elapsedDays ? `over ${cal.elapsedDays} ${cal.elapsedDays === 1 ? "day" : "days"} so far` : "Month hasn't started"}
        </Tile>
        <Tile
          icon={<EstimateIcon className="size-5" />}
          label="Active days"
          value={String(cal.activeDays)}
          unit={`/ ${cal.elapsedDays || cal.days.length}`}
        >
          {cal.tasksDone} {cal.tasksDone === 1 ? "task" : "tasks"} completed
        </Tile>
        <Tile
          icon={<FlameIcon className="size-5" />}
          label="Best day"
          value={cal.bestDay ? formatMinutes(cal.bestDay.actualSeconds / 60) : "–"}
        >
          {cal.bestDay ? formatDate(cal.bestDay.date, "EEEE, d MMM") : "No time tracked yet"}
        </Tile>
      </section>

      <section aria-label={`${formatDate(cal.firstDay, "MMMM yyyy")} days`} className="rounded-3xl border bg-card/60 p-2 shadow-xs sm:p-4">
        <div className="grid grid-cols-7 gap-1 sm:gap-2" aria-hidden="true">
          {WEEKDAYS.map((d) => (
            <div key={d} className="pb-1 text-center text-[11px] font-medium tracking-wide text-muted-foreground uppercase sm:text-xs">
              <span className="sm:hidden">{d.charAt(0)}</span>
              <span className="hidden sm:inline">{d}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {Array.from({ length: lead }, (_, i) => (
            <div key={`lead-${i}`} aria-hidden="true" />
          ))}
          {cal.days.map((day, i) => (
            <DayCell key={day.date} day={day} today={today} index={lead + i} />
          ))}
          {Array.from({ length: trail }, (_, i) => (
            <div key={`trail-${i}`} aria-hidden="true" />
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 px-1 text-xs text-muted-foreground">
          <span className="mr-auto inline-flex items-center gap-1">
            <ActualIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" /> Actual time spent
          </span>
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

/** One day: its date and the actual time spent, nothing else. */
function DayCell({ day, today, index }: { day: CalendarDay; today: string; index: number }) {
  const isToday = day.date === today;
  const isFuture = day.date > today;
  const level = levelFor(day.actualSeconds);
  const hasTime = day.actualSeconds >= 60;
  const label = `${formatDate(day.date, "EEEE d MMMM")}: ${hasTime ? formatMinutesLong(day.actualSeconds / 60) : "no time"} spent`;

  return (
    <Link
      href={day.date === today ? "/" : `/?date=${day.date}`}
      aria-label={label}
      title={label}
      style={{ "--i": index } as React.CSSProperties}
      className={cn(
        "enter-pop group relative flex aspect-square flex-col rounded-xl border border-border/60 p-1.5 transition-all duration-200 outline-none sm:aspect-auto sm:min-h-24 sm:rounded-2xl sm:p-2.5",
        "hover:-translate-y-0.5 hover:border-emerald-500/60 hover:shadow-lg hover:shadow-emerald-500/20 focus-visible:ring-3 focus-visible:ring-ring/50",
        level.className,
        isFuture && "opacity-50",
        isToday && "border-primary/60 ring-2 ring-primary/25",
      )}
    >
      <span
        className={cn(
          "flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors sm:size-7 sm:text-sm",
          isToday ? "bg-primary text-primary-foreground shadow-sm shadow-primary/40" : "group-hover:bg-black/5 dark:group-hover:bg-white/10",
        )}
      >
        {Number(day.date.slice(8))}
      </span>

      {hasTime && (
        <p className="mt-auto flex items-center justify-center gap-1 text-[11px] leading-none font-semibold tabular-nums sm:justify-start sm:text-base">
          <ActualIcon className="hidden size-4 shrink-0 opacity-80 transition-transform group-hover:scale-110 sm:block" aria-hidden="true" />
          <span className="sm:hidden">{(day.actualSeconds / 3600).toFixed(1)}h</span>
          <span className="hidden sm:inline">{formatMinutesLong(day.actualSeconds / 60)}</span>
        </p>
      )}
    </Link>
  );
}

function Tile({
  icon,
  label,
  value,
  unit,
  featured,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit?: string;
  featured?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "lift relative overflow-hidden rounded-2xl border bg-card p-4 shadow-xs",
        featured && "sheen border-primary/25 bg-gradient-to-br from-primary/[0.09] via-card to-card",
      )}
    >
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span
          className={cn(
            "flex size-7 items-center justify-center rounded-lg",
            featured ? "bg-primary/12 text-primary" : "bg-muted text-foreground/70",
          )}
        >
          {icon}
        </span>
        {label}
      </div>
      <p className="mt-2.5 text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">
        {value}
        {unit && <span className="ml-1 text-sm font-normal text-muted-foreground">{unit}</span>}
      </p>
      <p className="mt-1 truncate text-xs text-muted-foreground">{children}</p>
    </div>
  );
}
