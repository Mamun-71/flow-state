import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { HabitCheckin } from "@/components/habit-checkin";
import { HabitsIcon } from "@/components/icons";
import { UpcomingExams } from "@/components/job-board";
import type { HabitView } from "@/lib/habits";
import type { UpcomingExam } from "@/lib/jobs";
import { cn } from "@/lib/utils";

const more = "inline-flex items-center gap-1 text-xs font-normal text-muted-foreground underline-offset-4 hover:text-foreground hover:underline";

/** Today's habits to check off and the nearest exams, under the study cards. Each shows only if it has something. */
export function TodayExtras({ habits, exams, today }: { habits: HabitView[]; exams: UpcomingExam[]; today: string }) {
  if (habits.length === 0 && exams.length === 0) return null;
  const kept = habits.filter((h) => h.logs[today]?.status === "kept").length;
  const both = habits.length > 0 && exams.length > 0;

  return (
    <section aria-label="Habits and exams" className={cn("mt-4 grid gap-4 [&>*]:min-w-0", both && "lg:grid-cols-2")}>
      {habits.length > 0 && (
        <div className="rounded-3xl border bg-card p-5 md:p-6">
          <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 font-heading text-base font-semibold">
            <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <HabitsIcon className="size-4" />
            </span>
            <span className="whitespace-nowrap">Today&apos;s habits</span>
            <span className="text-sm font-normal whitespace-nowrap text-muted-foreground tabular-nums">
              {kept} of {habits.length} done
            </span>
            <Link href="/habits" className={cn(more, "ml-auto whitespace-nowrap")}>
              All habits <ArrowRightIcon className="size-3" aria-hidden="true" />
            </Link>
          </div>
          <HabitCheckin key={today} habits={habits} day={today} compact />
        </div>
      )}
      {exams.length > 0 && (
        <UpcomingExams
          exams={exams}
          stacked
          action={
            <Link href="/jobs?view=exam" className={more}>
              All jobs <ArrowRightIcon className="size-3" aria-hidden="true" />
            </Link>
          }
        />
      )}
    </section>
  );
}
