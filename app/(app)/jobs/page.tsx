import type { Metadata } from "next";
import { JobBoard } from "@/components/job-board";
import { getJobs } from "@/lib/jobs";

export const metadata: Metadata = { title: "Jobs" };

export default async function JobsPage() {
  const { jobs, needsSetup } = await getJobs();
  return <JobBoard jobs={jobs} needsSetup={needsSetup} />;
}
