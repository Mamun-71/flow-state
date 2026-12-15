import type { Metadata } from "next";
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
    </div>
  );
}
