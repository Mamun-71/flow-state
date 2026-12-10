import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { HabitsIcon } from "@/components/icons";
import { HabitsView } from "@/components/habits-view";
import { getHabitsOverview } from "@/lib/habits";
import { canEditDay } from "@/lib/habit-rules";
import { isDateStr, todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "Habits" };

export default async function HabitsPage({ searchParams }: PageProps<"/habits">) {
  const { day: dayParam } = await searchParams;
  const today = todayStr();
  const day = isDateStr(dayParam) && canEditDay(dayParam, today) ? dayParam : today;
  const overview = await getHabitsOverview(today);

  return (
    <div className="grid gap-6">
      <PageHeader
        icon={<HabitsIcon className="size-6.5" />}
        title="Habits"
        description="Check off each day, then close it with a quick review."
      />
      {overview.ready ? (
        <HabitsView active={overview.active} archived={overview.archived} day={day} today={today} />
      ) : (
        <SetupNeeded script={overview.script} />
      )}
    </div>
  );
}

function SetupNeeded({ script }: { script: string }) {
  const upgrade = script.startsWith("010");
  return (
    <div className="rounded-3xl border border-dashed bg-card/50 p-6 text-sm">
      <p className="font-semibold">{upgrade ? "One step to switch on the new habit kinds" : "One step to turn on Habits"}</p>
      <p className="mt-1 text-muted-foreground">
        In Supabase → SQL Editor, run <code className="rounded bg-muted px-1.5 py-0.5">supabase/{script}</code> once, then reload this page.{" "}
        {upgrade
          ? "It turns your habits into Do by unit, Do by check and Avoid, and keeps all their history."
          : "It only adds new tables; nothing existing changes."}
      </p>
    </div>
  );
}