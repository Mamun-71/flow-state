import { CategoryTime } from "@/components/category-time";
import { ConsistencyHeatmap } from "@/components/stats-charts";
import { YearCalendar, YearPicker } from "@/components/year-calendar";
import { StudyDayDetails } from "@/components/study-day-dialog";
import { StudyGoalPicker } from "@/components/study-goal-picker";
import { cn } from "@/lib/utils";
import type { Stats } from "@/lib/stats";
import { formatDate, periodLabel } from "@/lib/dates";
import { formatMinutes } from "@/lib/time";

const hm = (seconds: number) => (seconds < 60 ? "0m" : formatMinutes(Math.round(seconds / 60)));

/** Everything under the Statistics header, for one period. */
export function StatsView({
  stats,
  today,
  pickedYear,
  goal = { ready: false, minutes: null },
}: {
  stats: Stats;
  today: string;
  pickedYear?: number;
  goal?: { ready: boolean; minutes: number | null };
}) {
  const goalSeconds = goal.minutes ? goal.minutes * 60 : undefined;
  return (
    <>
      <Overview stats={stats} today={today} goalSeconds={goalSeconds} />

      <Card
        title={`Hours per day, ${stats.year.year}`}
        description="Every day of the year with the time you studied. Tap a day to see what you studied."
        action={<YearPicker value={stats.year.year} period={stats.period} picked={pickedYear} today={today} />}
      >
        <StudyDayDetails>
          <YearCalendar days={stats.year.days} today={today} goalSeconds={goalSeconds} goalPicker={<StudyGoalPicker minutes={goal.minutes} ready={goal.ready} />} />
        </StudyDayDetails>
      </Card>

      <Card title="Time by category" description={`Each category and subcategory, ${stats.period === 0 ? "all time" : `the last ${periodLabel(stats.period)}`}.`}>
        <CategoryTime rows={stats.breakdown} />
      </Card>
    </>
  );
}

/** The headline: total time, how it compares, and how steady it was. */
function Overview({ stats, today, goalSeconds }: { stats: Stats; today: string; goalSeconds?: number }) {
  const goalDays = goalSeconds ? stats.days.filter((d) => d.seconds >= goalSeconds).length : 0;
  const pct = stats.changeRatio === null ? null : Math.round(stats.changeRatio * 100);
  return (
    <section aria-label="Overview" className="grid gap-6 rounded-3xl border bg-card p-5 md:p-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
      <div>
        <p className="font-heading text-6xl leading-none font-semibold tracking-[-0.04em] tabular-nums md:text-7xl">{hm(stats.totalSeconds)}</p>
        <p className="mt-3 text-muted-foreground">
          {stats.period === 0 ? "studied in all, since you started" : `studied in the last ${periodLabel(stats.period)}`}
          {pct === null
            ? "."
            : pct === 0
              ? ", the same as the period before."
              : `, ${Math.abs(pct)}% ${pct > 0 ? "more" : "less"} than the ${periodLabel(stats.period)} before (${hm(stats.previousSeconds)}).`}
        </p>
        <dl className={cn("mt-6 grid grid-cols-2 gap-x-6 gap-y-4", goalSeconds ? "sm:grid-cols-4" : "sm:grid-cols-3")}>
          <Fact label="Daily average" value={hm(stats.dailyAverageSeconds)} />
          <Fact label="Study days" value={`${stats.activeDays} of ${stats.days.length}`} hint="15 minutes or more" />
          <Fact label="Best day" value={stats.best ? hm(stats.best.seconds) : "–"} hint={stats.best ? formatDate(stats.best.day, "EEE d MMM") : undefined} />
          {goalSeconds ? <Fact label="Goal met" value={`${goalDays} of ${stats.days.length}`} hint={`days with ${hm(goalSeconds)} or more`} /> : null}
        </dl>
      </div>
      <div className="min-w-0 lg:max-w-[34rem]">
        <ConsistencyHeatmap days={stats.days} today={today} />
      </div>
    </section>
  );
}

function Fact({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold tracking-tight tabular-nums">{value}</dd>
      {hint && <dd className="text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}

function Card({ title, description, action, children }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-3xl border bg-card p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h2 className="font-heading text-[1.05rem] font-semibold tracking-tight">{title}</h2>
        {action}
      </div>
      {description && <p className="mt-0.5 mb-4 text-xs text-muted-foreground">{description}</p>}
      {children}
    </section>
  );
}
