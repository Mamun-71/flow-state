import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { JobBoard } from "@/components/job-board";
import { JobStatsView, JobTabs } from "@/components/job-stats";
import { JobsIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { ModuleSetup } from "@/components/module-setup";
import { getJobStats, getJobsPage, parseJobFilters } from "@/lib/jobs";
import { todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "Jobs" };

export default async function JobsPage({ searchParams }: PageProps<"/jobs">) {
  const sp = await searchParams;

  if (sp.tab === "stats") {
    const stats = await getJobStats(todayStr());
    return (
      <div className="grid gap-6">
        <PageHeader icon={<JobsIcon className="size-6.5" />} eyebrow="Career" title="Job applications" description="How your applications have gone so far." />
        <JobTabs active="stats" />
        {stats ? <JobStatsView stats={stats} /> : <ModuleSetup file="004_jobs.sql" what="Jobs" />}
      </div>
    );
  }

  const filters = parseJobFilters(sp);
  const data = await getJobsPage(filters, todayStr());

  if (filters.page > data.pageCount) {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.view) params.set("view", filters.view);
    if (filters.grade) params.set("grade", filters.grade);
    if (data.pageCount > 1) params.set("page", String(data.pageCount));
    const qs = params.toString();
    redirect(qs ? `/jobs?${qs}` : "/jobs");
  }

  return <JobBoard data={data} filters={filters} />;
}
