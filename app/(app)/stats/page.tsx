import type { Metadata } from "next";
import { PeriodPicker } from "@/components/period-picker";
import { PageHeader } from "@/components/page-header";
import { StatsIcon } from "@/components/icons";
import { StatsView } from "@/components/stats-view";
import { getStats } from "@/lib/stats";
import { formatDate, parsePeriod, todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "Statistics" };

export default async function StatsPage({ searchParams }: PageProps<"/stats">) {
  const { period: periodParam } = await searchParams;
  const period = parsePeriod(periodParam);
  const stats = await getStats(period);
  const today = todayStr();

  return (
    <div className="grid gap-6">
      <PageHeader
        icon={<StatsIcon className="size-6.5" />}
        title="Statistics"
        description={`${formatDate(stats.startDate, "d MMM")} to ${formatDate(stats.endDate, "d MMM yyyy")}`}
        actions={<PeriodPicker value={period} />}
      />

      <StatsView stats={stats} today={today} />
    </div>
  );
}
