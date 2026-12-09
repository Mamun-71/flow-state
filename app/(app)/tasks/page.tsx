import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { TasksIcon } from "@/components/icons";
import { TaskList } from "@/components/task-list";
import { getAllTasks, getCategories } from "@/lib/data";
import { todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "Tasks" };

export default async function TasksPage() {
  const [tasks, categories] = await Promise.all([getAllTasks(), getCategories()]);

  return (
    <div className="grid gap-6">
      <PageHeader
        icon={<TasksIcon className="size-6.5" />}
        title="All tasks"
        description="Grouped by category and subcategory, most recently active first."
      />
      <TaskList tasks={tasks} categories={categories} today={todayStr()} />
    </div>
  );
}
