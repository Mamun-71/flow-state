import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { MoneyIcon } from "@/components/icons";
import { ModuleSetup } from "@/components/module-setup";
import { MoneySetup } from "@/components/money/money-setup";
import { getMoney } from "@/lib/money";
import { todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "Accounts & budgets" };

export default async function MoneySetupPage() {
  const today = todayStr();
  const data = await getMoney(today.slice(0, 7), today);
  return (
    <div className="grid gap-6">
      <PageHeader icon={<MoneyIcon className="size-6.5" />} eyebrow="Money" title="Accounts & budgets" description="Your accounts, categories and monthly limits." />
      {data.ready ? <MoneySetup data={data} /> : <ModuleSetup file="008_money_todo_notes.sql" what="Money" />}
    </div>
  );
}
