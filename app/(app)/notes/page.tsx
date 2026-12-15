import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { NotesIcon } from "@/components/icons";
import { ModuleSetup } from "@/components/module-setup";
import { NotesView } from "@/components/notes-view";
import { getNotes } from "@/lib/modules-data";
import { todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "Notes" };

export default async function NotesPage({ searchParams }: PageProps<"/notes">) {
  const { note } = await searchParams;
  const data = await getNotes();
  return (
    <div className="grid gap-6">
      <PageHeader icon={<NotesIcon className="size-6.5" />} title="Daily Notes" description="A page for each day. Saves as you type." />
      {data.ready ? <NotesView notes={data.notes} emotionReady={data.emotionReady} allEmotions={data.allEmotions} today={todayStr()} openId={typeof note === "string" ? note : undefined} /> : <ModuleSetup file="008_money_todo_notes.sql" what="Notes" />}
    </div>
  );
}
