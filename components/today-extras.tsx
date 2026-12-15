import Link from "next/link";
import { ArrowRightIcon, WalletIcon } from "lucide-react";
import { HabitCheckin } from "@/components/habit-checkin";
import { HabitsIcon } from "@/components/icons";
import { UpcomingExams } from "@/components/job-board";
import { formatDate } from "@/lib/dates";
import type { HabitView } from "@/lib/habits";
import type { UpcomingExam } from "@/lib/jobs";
import type { MonthMoney } from "@/lib/money";
import { formatTaka } from "@/lib/money-rules";
import { cn } from "@/lib/utils";

const more = "inline-flex items-center gap-1 text-xs font-normal text-muted-foreground underline-offset-4 hover:text-foreground hover:underline";

/**
 * Under the study cards: today's habits (and yesterday's still unmarked), the nearest exams,
 * and last month's money in the first week of a month. Each shows only if it has something.
 */
export function TodayExtras({
  habits,
  yesterdayHabits = [],
  exams,
  money = null,
  today,
  yesterday,
}: {
  habits: HabitView[];
  yesterdayHabits?: HabitView[];
  exams: UpcomingExam[];
  money?: MonthMoney | null;
  today: string;
  yesterday: string;
}) {
  const showHabits = habits.length > 0 || yesterdayHabits.length > 0;
  const cards = [showHabits, exams.length > 0, Boolean(money)].filter(Boolean).length;
  if (cards === 0) return null;
  const kept = habits.filter((h) => h.logs[today]?.status === "kept").length;

  return (
    <section aria-label="Habits, exams and money" className={cn("mt-4 grid gap-4 [&>*]:min-w-0", cards > 1 && "lg:grid-cols-2")}>
      {showHabits && (
        <div className="rounded-3xl border bg-card p-5 md:p-6">
          <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 font-heading text-base font-semibold">
            <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <HabitsIcon className="size-4" />
            </span>
            <span className="whitespace-nowrap">Today&apos;s habits</span>
            {habits.length > 0 && (
              <span className="text-sm font-normal whitespace-nowrap text-muted-foreground tabular-nums">
                {kept} of {habits.length} done
              </span>
            )}
            <Link href="/habits" className={cn(more, "ml-auto whitespace-nowrap")}>
              All habits <ArrowRightIcon className="size-3" aria-hidden="true" />
            </Link>
          </div>
          {habits.length > 0 ? (
            <HabitCheckin key={today} habits={habits} day={today} compact />
          ) : (
            <p className="text-sm text-muted-foreground">Nothing scheduled today.</p>
          )}
          {yesterdayHabits.length > 0 && (
            <details className="group mt-3 rounded-2xl border border-status-over/40 bg-status-over/[0.07] px-3 py-2" open={habits.length === 0}>
              <summary className="cursor-pointer text-sm marker:content-none">
                <span className="font-medium">
                  Yesterday: {yesterdayHabits.length} not marked
                </span>
                <span className="text-muted-foreground"> · mark them before the day closes</span>
              </summary>
              <div className="mt-2 pb-1">
                <HabitCheckin key={yesterday} habits={yesterdayHabits} day={yesterday} compact />
              </div>
            </details>
          )}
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
      {money && <MonthMoneyCard money={money} />}
    </section>
  );
}

/** Last month in short: in, out, what was left, and where most of it went. */
function MonthMoneyCard({ money }: { money: MonthMoney }) {
  const { summary: s, previousSpending } = money;
  const change = previousSpending > 0 ? Math.round(((s.spending - previousSpending) / previousSpending) * 100) : null;
  const max = Math.max(...s.topSpending.map((c) => c.poisha), 1);

  return (
    <div className="rounded-3xl border bg-card p-5 md:p-6">
      <div className="mb-4 flex items-center gap-2 font-heading text-base font-semibold">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary/12 text-primary">
          <WalletIcon className="size-4" />
        </span>
        {formatDate(`${money.month}-01`, "MMMM")} money
        <Link href={`/money?month=${money.month}`} className={cn(more, "ml-auto")}>
          Details <ArrowRightIcon className="size-3" aria-hidden="true" />
        </Link>
      </div>
      <dl className="grid grid-cols-3 gap-3">
        <div>
          <dt className="text-xs text-muted-foreground">Came in</dt>
          <dd className="font-semibold text-status-done tabular-nums">{formatTaka(s.income, { compact: true })}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Spent</dt>
          <dd className="font-semibold tabular-nums">{formatTaka(s.spending, { compact: true })}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{s.net >= 0 ? "Saved" : "Short"}</dt>
          <dd className={cn("font-semibold tabular-nums", s.net < 0 && "text-destructive")}>{formatTaka(Math.abs(s.net), { compact: true })}</dd>
        </div>
      </dl>
      {change !== null && (
        <p className="mt-3 text-xs text-muted-foreground">
          Spending was{" "}
          <span className={cn("font-medium", change > 0 ? "text-destructive" : "text-status-done")}>
            {change === 0 ? "the same as" : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than`}
          </span>{" "}
          the month before.
        </p>
      )}
      {s.topSpending.length > 0 && (
        <ul className="mt-4 grid gap-2" aria-label="Most spent on">
          {s.topSpending.map((c) => (
            <li key={c.id ?? "none"} className="grid gap-1">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate">{c.name}</span>
                <span className="font-medium tabular-nums">{formatTaka(c.poisha, { compact: true })}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div className="h-full rounded-full" style={{ width: `${(c.poisha / max) * 100}%`, backgroundColor: c.color ?? "var(--primary)" }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
