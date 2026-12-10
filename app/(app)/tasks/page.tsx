import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { TasksIcon } from "@/components/icons";
import { TaskList } from "@/components/task-list";
import { getCategories, getTaskPage } from "@/lib/data";
import type { TaskStatus } from "@/lib/database.types";
import { todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "Tasks" };

const STATUSES: TaskStatus[] = ["todo", "in_progress", "done"];
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(one(params.page), 10) || 1);
  const status = STATUSES.find((s) => s === one(params.status)) ?? null;
  const q = one(params.q).trim().slice(0, 100);

  const [data, categories] = await Promise.all([getTaskPage({ page, status, q }), getCategories()]);

  return (
    <div className="grid gap-6">
      <PageHeader
        icon={<TasksIcon className="size-6.5" />}
        title="All tasks"
        description="Grouped by category and subcategory, most recently active first."
      />
      <TaskList data={data} status={status} q={q} categories={categories} today={todayStr()} />
    </div>
  );
}
