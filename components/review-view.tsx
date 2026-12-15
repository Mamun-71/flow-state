import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { HabitsIcon, MoneyIcon, NotesIcon, ReviewIcon, StudyIcon, TodoIcon, JobsIcon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { addDays, formatDate } from "@/lib/dates";
import { compareText, weekLabel } from "@/lib/review-rules";
import type { WeeklyReview } from "@/lib/review";
import { MARK_CLASS, MARK_LABEL } from "@/lib/habit-marks";
import { emotionStyle, mostFelt } from "@/lib/emotions";
import { JOB_STATUS_LABEL, jobCode } from "@/lib/job-meta";
import { formatTaka } from "@/lib/money-rules";
import { formatMinutesLong } from "@/lib/time";
import { cn } from "@/lib/utils";

const hm = (seconds: number) => (seconds < 60 ? "0m" : formatMinutesLong(Math.floor(seconds / 60)));
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** One week, every module: what happened, and how it compares with the week before. */
export function ReviewView({ review, today }: { review: WeeklyReview; today: string }) {
  const { week, study, money, habits, todos, notes, jobs } = review;
  const partial = week.current;
  const navBtn = cn(buttonVariants({ variant: "outline", size: "icon" }), "size-10 rounded-xl");

  // The fourth ledger entry: money if it's set up, otherwise habits.
  const fourth = money
    ? { label: "Spent", value: formatTaka(money.spent), hint: compareText(money.spent, money.prevSpent, partial) }
    : habits
      ? { label: "Habits kept", value: `${pct(habits.kept, habits.scheduled)}%`, hint: `${habits.kept} of ${habits.scheduled} scheduled days` }
      : null;

  return (
    <div className="grid gap-6">
      <PageHeader
        icon={<ReviewIcon className="size-6.5" />}
        eyebrow={partial ? "This week so far" : "Weekly review"}
        title={weekLabel(week.start, week.end)}
        description="Friday to Thursday, across every module"
        actions={
          <nav aria-label="Week" className="flex flex-wrap items-center gap-1.5">
            <Link href="/review/year" className={cn(buttonVariants({ variant: "ghost" }), "h-10 rounded-xl px-3")}>
              {today.slice(0, 4)} in review
            </Link>
            <Link href={`/review?week=${week.prevStart}`} className={navBtn} aria-label="Previous week">
              <ChevronLeftIcon />
            </Link>
            {partial ? (
              <Link href="/review" className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-xl px-3.5")}>
                Last week
              </Link>
            ) : (
              <Link href={`/review?week=${today}`} className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-xl px-3.5")}>
                This week
              </Link>
            )}
            {week.next ? (
              <Link href={`/review?week=${week.next}`} className={navBtn} aria-label="Next week">
                <ChevronRightIcon />
              </Link>
            ) : (
              <span className={cn(navBtn, "pointer-events-none opacity-40")} aria-hidden="true">
                <ChevronRightIcon />
              </span>
            )}
          </nav>
        }
      />

      {/* The week's ledger */}
      <section aria-label="The week in numbers" className="grid grid-cols-3 overflow-hidden rounded-3xl border bg-card lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <div className="col-span-3 p-5 md:p-6 lg:col-span-1">
          <p className="text-sm text-muted-foreground">Studied</p>
          <p className="mt-2 font-heading text-5xl leading-none font-semibold tracking-[-0.04em] whitespace-nowrap tabular-nums">{hm(study.total)}</p>
          <p className="mt-3 text-xs text-muted-foreground">{compareText(study.total, study.prevTotal, partial)}</p>
        </div>
        <Figure label="Study days" value={`${study.studyDays} of ${week.elapsed}`} hint="With 30 minutes or more" />
        <Figure label="Tasks finished" value={String(study.tasksDone)} hint={compareText(study.tasksDone, study.prevTasksDone, partial)} className="border-l" />
        {fourth && <Figure label={fourth.label} value={fourth.value} hint={fourth.hint} className="border-l" />}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <StudySection study={study} today={today} />
        {habits && <HabitsSection habits={habits} partial={partial} />}
        {money && <MoneySection money={money} month={week.start.slice(0, 7)} partial={partial} />}
        {todos && <TodoSection todos={todos} partial={partial} />}
        {notes && <NotesSection notes={notes} elapsed={week.elapsed} today={today} />}
        {jobs && <JobsSection jobs={jobs} nextStart={addDays(week.end, 1)} />}
      </div>
    </div>
  );
}

function Figure({ label, value, hint, className }: { label: string; value: string; hint: string; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col border-t p-3 sm:p-5 md:p-6 lg:border-t-0 lg:border-l", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-lg font-semibold tracking-tight whitespace-nowrap tabular-nums sm:text-2xl">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function Section({
  title,
  icon,
  href,
  linkLabel,
  className,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  href?: string;
  linkLabel?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title} className={cn("flex min-w-0 flex-col gap-4 rounded-3xl border bg-card p-5 md:p-6", className)}>
      <header className="flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</span>
        <h2 className="font-heading text-lg font-semibold tracking-tight">{title}</h2>
        {href && (
          <Link href={href} className="ml-auto rounded-md text-sm text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
            {linkLabel}
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

/** A plain line of figures: big value, small label. */
function Stats({ items }: { items: { label: string; value: string; tone?: "bad" | "good" }[] }) {
  return (
    <dl className="grid grid-cols-3 divide-x rounded-2xl border">
      {items.map((s) => (
        <div key={s.label} className="min-w-0 px-3 py-2.5">
          <dt className="truncate text-xs text-muted-foreground">{s.label}</dt>
          <dd className={cn("mt-0.5 font-semibold tabular-nums", s.tone === "bad" && "text-destructive", s.tone === "good" && "text-status-done")}>{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function StudySection({ study, today }: { study: WeeklyReview["study"]; today: string }) {
  const max = Math.max(...study.days.map((d) => d.seconds), 3600);
  return (
    <Section title="Study" icon={<StudyIcon className="size-4.5" />} href={`/calendar?month=${study.days[0].date.slice(0, 7)}`} linkLabel="Open calendar" className="lg:col-span-2">
      <div className="grid gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ol className="flex h-44 items-end gap-2" aria-label="Time studied each day">
          {study.days.map((d) => {
            const isBest = study.best?.date === d.date;
            const future = d.date > today;
            return (
              <li key={d.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                <span className={cn("text-[10px] whitespace-nowrap tabular-nums sm:text-[11px]", isBest ? "font-semibold text-foreground" : "text-muted-foreground")}>
                  {d.seconds >= 60 ? hm(d.seconds) : ""}
                </span>
                <span
                  className={cn("w-full rounded-lg", future ? "border border-dashed bg-transparent" : isBest ? "bg-primary" : "bg-primary/35")}
                  style={{ height: `${Math.max(future ? 6 : 3, (d.seconds / max) * 100)}%` }}
                  aria-hidden="true"
                />
                <Link href={d.date === today ? "/" : `/?date=${d.date}`} className="rounded text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
                  {formatDate(d.date, "EEE")}
                  <span className="sr-only">
                    , {formatDate(d.date, "d MMMM")}: {d.seconds >= 60 ? hm(d.seconds) : "no study"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
        <div className="grid content-start gap-3">
          <p className="text-sm text-muted-foreground">
            {study.best ? (
              <>
                Best day: <span className="font-medium text-foreground">{formatDate(study.best.date, "EEEE")}</span>, {hm(study.best.seconds)}
              </>
            ) : (
              "No study tracked this week."
            )}
          </p>
          {study.subjects.length > 0 && (
            <ul className="grid gap-2.5" aria-label="Time by subject">
              {study.subjects.map((s) => (
                <li key={s.id} className="grid gap-1">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color ?? "var(--status-todo)" }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{s.name}</span>
                    <span className="text-muted-foreground tabular-nums">{hm(s.seconds)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <div className="h-full rounded-full" style={{ width: `${pct(s.seconds, study.total)}%`, backgroundColor: s.color ?? "var(--status-todo)" }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Section>
  );
}

function HabitsSection({ habits, partial }: { habits: NonNullable<WeeklyReview["habits"]>; partial: boolean }) {
  const rate = pct(habits.kept, habits.scheduled);
  const prevRate = pct(habits.prevKept, habits.prevScheduled);
  return (
    <Section title="Habits" icon={<HabitsIcon className="size-4.5" />} href="/habits" linkLabel="Open habits">
      {habits.rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No habits yet.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            <span className="font-heading text-2xl font-semibold text-foreground tabular-nums">{rate}%</span> kept, {habits.kept} of {habits.scheduled} scheduled days.{" "}
            {habits.prevScheduled > 0 && (rate === prevRate ? `Same as ${partial ? "last week" : "the week before"}.` : `${partial ? "Last week" : "The week before"}: ${prevRate}%.`)}
          </p>
          <ul className="grid gap-2.5">
            {habits.rows.map((h) => (
              <li key={h.id} className="flex items-center gap-3">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: h.color ?? "var(--primary)" }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm">{h.name}</span>
                <ol className="flex gap-1" aria-label={`${h.name}, each day`}>
                  {h.marks.map((m) => (
                    <li
                      key={m.day}
                      title={`${formatDate(m.day, "EEE d MMM")}: ${m.mark === "future" ? "still to come" : MARK_LABEL[m.mark]}`}
                      className={cn("size-4 rounded-[4px]", m.mark === "future" ? "border border-dashed" : MARK_CLASS[m.mark], m.mark === "off" && "border border-border/60")}
                    >
                      <span className="sr-only">
                        {formatDate(m.day, "EEEE")}: {m.mark === "future" ? "still to come" : MARK_LABEL[m.mark]}
                      </span>
                    </li>
                  ))}
                </ol>
                <span className="w-9 text-right text-xs text-muted-foreground tabular-nums">
                  {h.kept}/{h.scheduled}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  );
}

function MoneySection({ money, month, partial }: { money: NonNullable<WeeklyReview["money"]>; month: string; partial: boolean }) {
  const top = money.categories[0]?.poisha ?? 1;
  return (
    <Section title="Money" icon={<MoneyIcon className="size-4.5" />} href={`/money/transactions?month=${month}`} linkLabel="Transactions">
      <Stats
        items={[
          { label: "Spent", value: formatTaka(money.spent) },
          { label: "Earned", value: formatTaka(money.earned), tone: money.earned ? "good" : undefined },
          { label: "Entries", value: String(money.entries) },
        ]}
      />
      <p className="text-sm text-muted-foreground">Spending: {lower(compareText(money.spent, money.prevSpent, partial))}.</p>
      {money.categories.length > 0 && (
        <ul className="grid gap-2.5" aria-label="Spending by category">
          {money.categories.map((c) => (
            <li key={c.id} className="grid gap-1">
              <div className="flex items-center gap-2 text-sm">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color ?? "var(--status-todo)" }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
                <span className="text-muted-foreground tabular-nums">{formatTaka(c.poisha)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div className="h-full rounded-full" style={{ width: `${pct(c.poisha, top)}%`, backgroundColor: c.color ?? "var(--status-todo)" }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {money.biggest && (
        <p className="text-sm text-muted-foreground">
          Biggest expense: <span className="font-medium text-foreground">{money.biggest.label}</span>, {formatTaka(money.biggest.poisha)} on {formatDate(money.biggest.day, "EEEE")}
        </p>
      )}
    </Section>
  );
}

function TodoSection({ todos, partial }: { todos: NonNullable<WeeklyReview["todos"]>; partial: boolean }) {
  return (
    <Section title="To-Do" icon={<TodoIcon className="size-4.5" />} href="/todo" linkLabel="Open to-dos">
      <Stats
        items={[
          { label: "Finished", value: String(todos.done), tone: todos.done ? "good" : undefined },
          { label: "Added", value: String(todos.added) },
          { label: partial ? "Overdue now" : "Overdue at the end", value: String(todos.overdue), tone: todos.overdue ? "bad" : undefined },
        ]}
      />
      <p className="text-sm text-muted-foreground">Finished: {lower(compareText(todos.done, todos.prevDone, partial))}.</p>
      {todos.finished.length > 0 && (
        <ul className="grid gap-1.5" aria-label="Finished this week">
          {todos.finished.map((t) => (
            <li key={t.id} className="flex items-center gap-2 text-sm">
              <span className="size-1.5 shrink-0 rounded-full bg-status-done" aria-hidden="true" />
              <span className="truncate">{t.title}</span>
            </li>
          ))}
          {todos.done > todos.finished.length && <li className="pl-3.5 text-xs text-muted-foreground">and {todos.done - todos.finished.length} more</li>}
        </ul>
      )}
    </Section>
  );
}

function NotesSection({ notes, elapsed, today }: { notes: NonNullable<WeeklyReview["notes"]>; elapsed: number; today: string }) {
  const top = mostFelt(notes.emotions.map((e) => e.emotion));
  return (
    <Section title="Notes" icon={<NotesIcon className="size-4.5" />} href="/notes" linkLabel="Open notes">
      <Stats
        items={[
          { label: "Days written", value: `${notes.daysWritten} of ${elapsed}` },
          { label: "Words", value: notes.words.toLocaleString() },
          { label: "Felt most", value: top ? `${top.emoji} ${top.label}` : "–" },
        ]}
      />
      <ol className="grid grid-cols-7 gap-1.5" aria-label="Emotion each day">
        {notes.emotions.map((m) => {
          const style = emotionStyle(m.emotion);
          const label = m.date > today ? "still to come" : (style?.label ?? "none");
          return (
            <li key={m.date} className="grid justify-items-center gap-1" title={`${formatDate(m.date, "EEE d MMM")}: ${label}`}>
              <span
                className={cn("flex h-7 w-full items-center justify-center rounded-md text-base leading-none", style ? "bg-muted/60" : m.date > today ? "border border-dashed" : "bg-muted")}
                aria-hidden="true"
              >
                {style?.emoji}
              </span>
              <span className="text-[11px] text-muted-foreground" aria-hidden="true">
                {formatDate(m.date, "EEE")}
              </span>
              <span className="sr-only">
                {formatDate(m.date, "EEEE")}: {label}
              </span>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

function JobsSection({ jobs, nextStart }: { jobs: NonNullable<WeeklyReview["jobs"]>; nextStart: string }) {
  return (
    <Section title="Jobs" icon={<JobsIcon className="size-4.5" />} href="/jobs" linkLabel="Open jobs">
      <p className="text-sm text-muted-foreground">
        <span className="font-heading text-2xl font-semibold text-foreground tabular-nums">{jobs.applied}</span>{" "}
        {jobs.applied === 1 ? "application" : "applications"} sent this week.
      </p>
      {jobs.upcoming.length === 0 ? (
        <p className="text-sm text-muted-foreground">No exams in the week from {formatDate(nextStart, "d MMM")}.</p>
      ) : (
        <div className="grid gap-2">
          <p className="text-sm font-medium">Exams the week after</p>
          <ul className="divide-y rounded-2xl border">
            {jobs.upcoming.map((j) => (
              <li key={j.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                <span className="w-16 shrink-0 text-xs text-muted-foreground tabular-nums">{formatDate(j.exam_date, "EEE d MMM")}</span>
                <span className="min-w-0 flex-1 truncate">
                  {JOB_STATUS_LABEL[j.status]} for {j.organization}
                </span>
                {j.serial > 0 && <span className="shrink-0 font-mono text-xs text-muted-foreground">{jobCode(j.serial)}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}
