import { TargetIcon, TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { HoursChart } from "@/components/hours-chart";
import { CategoryBreakdown } from "@/components/category-breakdown";
import { ConsistencyHeatmap, FocusBands, HourRhythm, WeekdayBars } from "@/components/stats-charts";
import type { EstimationRow, Stats } from "@/lib/stats";
import { formatDate, periodLabel } from "@/lib/dates";
import { formatMinutes } from "@/lib/time";
import { cn } from "@/lib/utils";

const hm = (seconds: number) => (seconds < 60 ? "0m" : formatMinutes(Math.round(seconds / 60)));

/** Everything under the Statistics header, for one period. */
export function StatsView({ stats, today }: { stats: Stats; today: string }) {
  return (
    <>
    <Overview stats={stats} today={today} />

    <Card title="Hours per day" description="Time counts on the day it was spent; a session past midnight is split.">
      <HoursChart buckets={stats.buckets} granularity={stats.granularity} />
    </Card>

    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Card title="When you study" description="All the time in this period, by hour of the day.">
        <HourRhythm hours={stats.hours} />
      </Card>
      <Card title="By weekday" description="Average time on each day of the week.">
        <WeekdayBars weekdays={stats.weekdays} />
      </Card>
    </div>

    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Focus sittings" description="How long you stay with a task once you press play.">
        <Focus stats={stats} />
      </Card>
      <Card title="Estimates" description="Completed tasks with tracked time: actual against planned.">
        <Estimates stats={stats} />
      </Card>
    </div>

    <Card title="By category" description="Select a category to see its subcategories.">
      <CategoryBreakdown rows={stats.breakdown} />
    </Card>
    </>
  );
}

/** The headline: total time, how it compares, and how steady it was. */
function Overview({ stats, today }: { stats: Stats; today: string }) {
  const pct = stats.changeRatio === null ? null : Math.round(stats.changeRatio * 100);
  return (
    <section aria-label="Overview" className="grid gap-6 rounded-3xl border bg-card p-5 md:p-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
      <div>
        <p className="font-heading text-6xl leading-none font-semibold tracking-[-0.04em] tabular-nums md:text-7xl">{hm(stats.totalSeconds)}</p>
        <p className="mt-3 text-muted-foreground">
          studied in the last {periodLabel(stats.period)}
          {pct === null
            ? "."
            : pct === 0
              ? ", the same as the period before."
              : `, ${Math.abs(pct)}% ${pct > 0 ? "more" : "less"} than the ${periodLabel(stats.period)} before (${hm(stats.previousSeconds)}).`}
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
          <Fact label="Daily average" value={hm(stats.dailyAverageSeconds)} />
          <Fact label="Study days" value={`${stats.activeDays} of ${stats.days.length}`} hint="15 minutes or more" />
          <Fact label="Current streak" value={dayCount(stats.currentStreak)} hint={`Longest ${dayCount(stats.longestStreak)}`} />
          <Fact label="Best day" value={stats.best ? hm(stats.best.seconds) : "–"} hint={stats.best ? formatDate(stats.best.day, "EEE d MMM") : undefined} />
        </dl>
      </div>
      <div className="min-w-0 lg:max-w-[34rem]">
        <ConsistencyHeatmap days={stats.days} today={today} />
      </div>
    </section>
  );
}

const dayCount = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

function Fact({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold tracking-tight tabular-nums">{value}</dd>
      {hint && <dd className="text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}

function Focus({ stats }: { stats: Stats }) {
  const { focus } = stats;
  if (focus.count === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Press play on a task to start measuring your sittings.</p>;
  }
  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-3 gap-4">
        <Fact label="Sittings" value={String(focus.count)} />
        <Fact label="Typical length" value={hm(focus.averageSeconds)} />
        <Fact label="Longest" value={hm(focus.longestSeconds)} />
      </dl>
      <FocusBands bands={focus.bands} />
    </div>
  );
}

function Estimates({ stats }: { stats: Stats }) {
  const { accuracy } = stats;
  const diff = accuracy === null ? null : Math.round((accuracy - 1) * 100);
  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-2 gap-4">
        <Fact label="Tasks completed" value={String(stats.tasksCompleted)} hint={`${(stats.tasksCompleted / stats.period).toFixed(1)} a day`} />
        <Fact
          label="Actual vs planned"
          value={accuracy === null ? "–" : `${Math.round(accuracy * 100)}%`}
          hint={
            diff === null
              ? "No completed tasks with time yet"
              : Math.abs(diff) <= 5
                ? "Right on your estimates"
                : `Tasks took ${Math.abs(diff)}% ${diff > 0 ? "longer" : "less time"}`
          }
        />
      </dl>
      <EstimationInsight rows={stats.estimation} />
    </div>
  );
}

function Card({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-3xl border bg-card p-5 md:p-6">
      <h2 className="font-heading text-[1.05rem] font-semibold tracking-tight">{title}</h2>
      {description && <p className="mt-0.5 mb-4 text-xs text-muted-foreground">{description}</p>}
      {children}
    </section>
  );
}




function EstimationInsight({ rows }: { rows: EstimationRow[] }) {
  if (rows.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Complete a few tasks with tracked time to see where your estimates drift.</p>;
  }
  return (
    <ul className="grid gap-3">
      {rows.map((r) => {
        const diff = Math.round((r.ratio - 1) * 100);
        const kind = diff > 10 ? "under" : diff < -10 ? "over" : "ok";
        const Icon = kind === "under" ? TrendingUpIcon : kind === "over" ? TrendingDownIcon : TargetIcon;
        return (
          <li key={r.id} className="flex items-start gap-3">
            <span
              className={cn(
                "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
                kind === "under" && "bg-status-over/15 text-status-over",
                kind === "over" && "bg-status-todo/15 text-status-todo",
                kind === "ok" && "bg-status-done/15 text-status-done",
              )}
              aria-hidden="true"
            >
              <Icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm">
                <span className="size-2 rounded-full" style={{ backgroundColor: r.color ?? "var(--status-todo)" }} aria-hidden="true" />
                <span className="font-medium">{r.name}</span>
                <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                  {r.tasks} {r.tasks === 1 ? "task" : "tasks"}
                </span>
              </p>
              <p className="text-xs text-muted-foreground">
                {kind === "under" && `You underestimate: tasks take ${diff}% longer than planned.`}
                {kind === "over" && `You overestimate: tasks take ${Math.abs(diff)}% less time than planned.`}
                {kind === "ok" && `Estimates are close (${diff >= 0 ? "+" : ""}${diff}%).`}
                {" "}
                {r.under > 0 && `${r.under} ran over`}
                {r.under > 0 && r.over > 0 && ", "}
                {r.over > 0 && `${r.over} finished early`}
                {(r.under > 0 || r.over > 0) && "."}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

