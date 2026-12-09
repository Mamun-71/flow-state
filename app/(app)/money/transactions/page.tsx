import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { MoneyIcon } from "@/components/icons";
import { ModuleSetup } from "@/components/module-setup";
import { TransactionsView } from "@/components/money/transactions-view";
import { getMoney } from "@/lib/money";
import { isMonthStr } from "@/lib/money-rules";
import { todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "Transactions" };

export default async function TransactionsPage({ searchParams }: PageProps<"/money/transactions">) {
  const { month: monthParam } = await searchParams;
  const today = todayStr();
  const month = isMonthStr(monthParam) && monthParam <= today.slice(0, 7) ? monthParam : today.slice(0, 7);
  const data = await getMoney(month, today);
  return (
    <div className="grid gap-6">
      <PageHeader icon={<MoneyIcon className="size-6.5" />} eyebrow="Money" title="Transactions" description="Every entry this month, by day." />
      {data.ready ? <TransactionsView data={data} today={today} /> : <ModuleSetup file="008_money_todo_notes.sql" what="Money" />}
    </div>
  );
}
