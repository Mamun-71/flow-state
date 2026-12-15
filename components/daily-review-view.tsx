import Link from "next/link";
import { ArrowRightIcon, NotebookPenIcon, WalletIcon } from "lucide-react";
import { DailyMoney, DailyNote, DailyTodos } from "@/components/daily-cards";
import { HabitCheckin } from "@/components/habit-checkin";
import { HabitsIcon, ReviewIcon, StudyIcon, TodoIcon } from "@/components/icons";
import { UpcomingExams } from "@/components/job-board";
import { PageHeader } from "@/components/page-header";
import type { DailyReview } from "@/lib/daily";
import { addDays, formatDate, formatTime } from "@/lib/dates";
import type { MonthMoney } from "@/lib/money";
import { formatTaka } from "@/lib/money-rules";
import { formatMinutes } from "@/lib/time";
import { cn } from "@/lib/utils";

const more = "inline-flex items-center gap-1 text-xs font-normal text-muted-foreground underline-offset-4 hover:text-foreground hover:underline";
const hm = (seconds: number) => (seconds < 60 ? "0m" : formatMinutes(Math.round(seconds / 60)));

/** One page for the whole day: study, money, habits, to-dos and the note, each ready to fill in. */
export function DailyReviewView({ review }: { review: DailyReview }) {
  const { today, study, money, habits, todos, note, exams } = review;
  const yesterday = addDays(today, -1);
  const kept = habits ? habits.today.filter((h) => h.logs[today]?.status === "kept").length : 0;
  const todosLeft = todos ? todos.filter((t) => !t.completed_at).length : 0;
  const todosDone = todos ? todos.length - todosLeft : 0;

  return (
    <div className="grid gap-6">
      <PageHeader icon={<ReviewIcon className="size-6.5" />} eyebrow="Daily review" title={formatDate(today, "EEEE, d MMMM")} description="Today in one place: fill in what happened as you go." />

      {/* The day in numbers */}
      <section aria-label="Today in numbers" className="grid grid-cols-2 overflow-hidden rounded-3xl border bg-card sm:grid-cols-4">
        <Ledger label="Studied" value={hm(study.totalSeconds)} hint={study.sittings ? `${study.sittings} ${study.sittings === 1 ? "sitting" : "sittings"}` : "Nothing yet"} />
        <Ledger label="Spent" value={money ? formatTaka(money.spent) : "–"} hint={money ? (money.income ? `${formatTaka(money.income)} came in` : "Today") : "Money isn't set up"} className="border-l" />
        <Ledger label="Habits" value={habits ? `${kept} of ${habits.today.length}` : "–"} hint={habits ? "Done today" : "Habits aren't set up"} className="border-t sm:border-t-0 sm:border-l" />
        <Ledger label="To-dos left" value={todos ? String(todosLeft) : "–"} hint={todos ? `${todosDone} done today` : "To-Do isn't set up"} className="border-t border-l sm:border-t-0" />
      </section>

      <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <Card icon={<StudyIcon className="size-4" />} title="Study" action={<Link href="/" className={more}>Open Study <ArrowRightIcon className="size-3" aria-hidden="true" /></Link>}>
          {study.tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing tracked yet. Start a task&apos;s timer on <Link href="/" className="font-medium text-foreground underline-offset-4 hover:underline">Study</Link>, or add time to a task there.
            </p>
          ) : (
            <>
              <p className="mb-3 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{hm(study.totalSeconds)}</span>
                {study.first && study.last ? `, ${formatTime(study.first)} to ${formatTime(study.last)}` : ""}
              </p>
              <ul className="grid gap-2.5">
                {study.tasks.map((t) => (
                  <li key={t.id} className="grid gap-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{t.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {t.category}
                          {t.subcategory ? ` · ${t.subcategory}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums">{hm(t.seconds)}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div className="h-full rounded-full" style={{ width: `${(t.seconds / study.totalSeconds) * 100}%`, backgroundColor: t.color ?? "var(--primary)" }} />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        {money && (
          <Card icon={<WalletIcon className="size-4" />} title="Money today">
            <DailyMoney money={money} today={today} />
          </Card>
        )}

        {habits && (
          <Card icon={<HabitsIcon className="size-4" />} title="Habits" action={<Link href="/habits" className={more}>All habits <ArrowRightIcon className="size-3" aria-hidden="true" /></Link>}>
            {habits.today.length > 0 ? <HabitCheckin key={today} habits={habits.today} day={today} compact /> : <p className="text-sm text-muted-foreground">Nothing scheduled today.</p>}
            {habits.yesterdayUnmarked.length > 0 && (
              <details className="group mt-3 rounded-2xl border border-status-over/40 bg-status-over/[0.07] px-3 py-2">
                <summary className="cursor-pointer text-sm marker:content-none">
                  <span className="font-medium">Yesterday: {habits.yesterdayUnmarked.length} not marked</span>
                  <span className="text-muted-foreground"> · mark them before the day closes</span>
                </summary>
                <div className="mt-2 pb-1">
                  <HabitCheckin key={yesterday} habits={habits.yesterdayUnmarked} day={yesterday} compact />
                </div>
              </details>
            )}
          </Card>
        )}

        {todos && (
          <Card icon={<TodoIcon className="size-4" />} title="To-dos">
            <DailyTodos todos={todos} today={today} />
          </Card>
        )}

        {note && (
          <Card icon={<NotebookPenIcon className="size-4" />} title="Today's note" className="lg:col-span-2">
            <DailyNote key={note.note?.id ?? "new"} note={note.note} today={today} emotionReady={note.emotionReady} allEmotions={note.allEmotions} />
          </Card>
        )}

        {money?.lastMonth && <MonthMoneyCard money={money.lastMonth} />}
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
      </div>
    </div>
  );
}

function Ledger({ label, value, hint, className }: { label: string; value: string; hint: string; className?: string }) {
  return (
    <div className={cn("min-w-0 p-4 md:p-5", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 truncate font-heading text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">{value}</p>
      <p className="mt-1 truncate text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function Card({ icon, title, action, className, children }: { icon: React.ReactNode; title: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className={cn("rounded-3xl border bg-card p-5 md:p-6", className)}>
      <div className="mb-4 flex items-center gap-2 font-heading text-base font-semibold">
        <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-foreground/75">{icon}</span>
        {title}
        {action && <span className="ml-auto">{action}</span>}
      </div>
      {children}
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
