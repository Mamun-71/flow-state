import Link from "next/link";
import { ArrowRightIcon, PlusIcon } from "lucide-react";
import { HabitCheckin } from "@/components/habit-checkin";
import { HabitsIcon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { isScheduled } from "@/lib/habit-rules";
import type { HabitView } from "@/lib/habits";
import { cn } from "@/lib/utils";

/** Today's habits on the Today page: tap to check off, or open the full review. */
export function TodayHabits({ habits, today }: { habits: HabitView[]; today: string }) {
  const due = habits.filter((h) => isScheduled(h.days, today));
  const kept = due.filter((h) => h.logs[today]?.status === "kept").length;
  const allDone = due.length > 0 && kept === due.length;

  return (
    <section aria-label="Today's habits" className="mt-6 rounded-3xl border bg-card p-4 shadow-xs md:p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-foreground/75">
          <HabitsIcon className="size-4.5" />
        </span>
        <h2 className="text-sm font-medium">Today&apos;s habits</h2>
        {due.length > 0 && (
          <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium tabular-nums", allDone ? "bg-status-done/15 text-status-done" : "bg-muted text-muted-foreground")}>
            {kept}/{due.length} kept
          </span>
        )}
        <Link
          href="/habits"
          className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {habits.length ? "Review & progress" : "Set up"} <ArrowRightIcon className="size-3.5" />
        </Link>
      </div>

      {habits.length === 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <p className="flex-1">Track daily habits like Namaz or No smoking, and check them off here.</p>
          <Link href="/habits" className={cn(buttonVariants({ variant: "outline" }), "h-9 gap-1.5 rounded-xl")}>
            <PlusIcon /> Add a habit
          </Link>
        </div>
      ) : due.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No habits scheduled today. Enjoy the day.</p>
      ) : (
        <div className="mt-3">
          <HabitCheckin habits={due} day={today} compact />
        </div>
      )}
    </section>
  );
}
