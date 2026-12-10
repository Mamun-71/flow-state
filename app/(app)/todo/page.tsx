import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { TodoIcon } from "@/components/icons";
import { ModuleSetup } from "@/components/module-setup";
import { TodoView } from "@/components/todo-view";
import { getTodos } from "@/lib/modules-data";
import { todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "To-Do" };

export default async function TodoPage({ searchParams }: PageProps<"/todo">) {
  const { view } = await searchParams;
  const data = await getTodos();
  return (
    <div className="grid gap-6">
      <PageHeader icon={<TodoIcon className="size-6.5" />} title="To-Do" description="Everyday tasks, by priority and due date." />
      {data.ready ? <TodoView todos={data.todos} repeatReady={data.repeatReady} today={todayStr()} initialView={view === "done" || view === "all" ? view : undefined} /> : <ModuleSetup file="008_money_todo_notes.sql" what="To-Do" />}
    </div>
  );
}
