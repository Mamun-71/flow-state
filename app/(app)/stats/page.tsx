import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { PeriodPicker } from "@/components/period-picker";
import { PageHeader } from "@/components/page-header";
import { StatsIcon } from "@/components/icons";
import { StatsView } from "@/components/stats-view";
import { getStats } from "@/lib/stats";
import { formatDate, parseCalendarYear, parsePeriod, todayStr } from "@/lib/dates";
import { getStudyGoal } from "@/lib/data";

export const metadata: Metadata = { title: "Statistics" };

export default async function StatsPage({ searchParams }: PageProps<"/stats">) {
  const { period: periodParam, year: yearParam } = await searchParams;
  const period = parsePeriod(periodParam);
  const today = todayStr();
  // A picked year stays in the address; no year means the current one.
  const year = parseCalendarYear(yearParam, today);
  const [stats, goal] = await Promise.all([getStats(period, year), getStudyGoal()]);

  return (
    <div className="grid gap-6">
      <PageHeader
        icon={<StatsIcon className="size-6.5" />}
        title="Statistics"
        description={`${formatDate(stats.startDate, "d MMM")} to ${formatDate(stats.endDate, "d MMM yyyy")}`}
        actions={<PeriodPicker value={period} year={year} />}
      />

      <StatsView stats={stats} today={today} pickedYear={year} goal={goal} />

      <Link
        href={stats.year.year === Number(today.slice(0, 4)) ? "/review/year" : `/review/year?year=${stats.year.year}`}
        className="flex items-center justify-between gap-3 rounded-3xl border bg-card p-5 outline-none transition-colors hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 md:px-6"
      >
        <span>
          <span className="block font-heading font-semibold">{stats.year.year} in review</span>
          <span className="block text-sm text-muted-foreground">Study, habits, jobs, notes and money, the whole year at once.</span>
        </span>
        <ArrowRightIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </div>
  );
}
