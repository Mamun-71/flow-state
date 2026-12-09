import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { JobBoard } from "@/components/job-board";
import { getJobsPage, parseJobFilters } from "@/lib/jobs";
import { todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "Jobs" };

export default async function JobsPage({ searchParams }: PageProps<"/jobs">) {
  const sp = await searchParams;
  const filters = parseJobFilters(sp);
  const data = await getJobsPage(filters, todayStr());

  if (filters.page > data.pageCount) {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.status) params.set("status", filters.status);
    if (filters.grade) params.set("grade", filters.grade);
    if (data.pageCount > 1) params.set("page", String(data.pageCount));
    const qs = params.toString();
    redirect(qs ? `/jobs?${qs}` : "/jobs");
  }

  return <JobBoard data={data} filters={filters} />;
}
