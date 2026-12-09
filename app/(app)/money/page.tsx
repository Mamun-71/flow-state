import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { MoneyIcon } from "@/components/icons";
import { ModuleSetup } from "@/components/module-setup";
import { MoneyOverview } from "@/components/money/money-overview";
import { getMoney } from "@/lib/money";
import { isMonthStr } from "@/lib/money-rules";
import { todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "Money" };

export default async function MoneyPage({ searchParams }: PageProps<"/money">) {
  const { month: monthParam } = await searchParams;
  const today = todayStr();
  const month = isMonthStr(monthParam) && monthParam <= today.slice(0, 7) ? monthParam : today.slice(0, 7);
  const data = await getMoney(month, today);
  return (
    <div className="grid gap-6">
      <PageHeader icon={<MoneyIcon className="size-6.5" />} title="Money" description="What you have, what came in, where it went." />
      {data.ready ? <MoneyOverview data={data} today={today} /> : <ModuleSetup file="008_money_todo_notes.sql" what="Money" />}
    </div>
  );
}
