import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { HabitsIcon, JobsIcon, MoneyIcon, NotesIcon, ReviewIcon, StudyIcon } from "@/components/icons";
import { formatDate } from "@/lib/dates";
import { formatTaka } from "@/lib/money-rules";
import { formatMinutesLong } from "@/lib/time";
import type { YearReview } from "@/lib/year-rules";
import { cn } from "@/lib/utils";

const hours = (seconds: number) => (seconds < 60 ? "0m" : formatMinutesLong(Math.round(seconds / 60)));
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** One calendar year across every module, made to look back on. */
export function YearReviewView({ review, today }: { review: YearReview; today: string }) {
  const { study, habits, jobs, notes, money } = review;
  const thisYear = Number(today.slice(0, 4));
  const years = Array.from({ length: thisYear - 2026 + 1 }, (_, i) => 2026 + i);
  const soFar = review.year === thisYear && review.through < `${review.year}-12-31`;
  const max = Math.max(...study.perMonth, 1);

  return (
    <div className="grid gap-6">
      <PageHeader
        icon={<ReviewIcon className="size-6.5" />}
        eyebrow={soFar ? `Up to ${formatDate(review.through, "d MMMM")}` : "Year in review"}
        title={`${review.year} in review`}
        description="Study, habits, jobs, notes and money, the whole year at once."
        actions={
          years.length > 1 ? (
            <nav aria-label="Year" className="inline-flex gap-1 rounded-xl bg-muted p-1">
              {years.map((y) => (
                <Link
                  key={y}
                  href={y === thisYear ? "/review/year" : `/review/year?year=${y}`}
                  aria-current={y === review.year ? "page" : undefined}
                  className={cn("rounded-lg px-2.5 py-1 text-sm tabular-nums text-muted-foreground hover:text-foreground", y === review.year && "bg-background font-medium text-foreground shadow-xs")}
                >
                  {y}
                </Link>
              ))}
            </nav>
          ) : (
            <Link href="/review" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Weekly review
            </Link>
          )
        }
      />

      {/* The headline */}
      <section aria-label="Study" className="grid gap-6 rounded-3xl border bg-card p-5 md:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <StudyIcon className="size-4" /> Studied in {review.year}
          </p>
          <p className="mt-2 font-heading text-6xl leading-none font-semibold tracking-[-0.04em] tabular-nums md:text-7xl">{hours(study.totalSeconds)}</p>
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4">
            <Fact label="Study days" value={String(study.studyDays)} hint="15 minutes or more" />
            <Fact label="Longest run" value={`${study.longestRun} ${study.longestRun === 1 ? "day" : "days"}`} hint="Study days in a row" />
            <Fact label="Best day" value={study.bestDay ? hours(study.bestDay.seconds) : "–"} hint={study.bestDay ? formatDate(study.bestDay.day, "EEE d MMM") : undefined} />
            <Fact label="Best month" value={study.bestMonth === null ? "–" : formatDate(`${review.year}-${String(study.bestMonth + 1).padStart(2, "0")}-01`, "MMMM")} hint={study.bestMonth === null ? undefined : hours(study.perMonth[study.bestMonth])} />
          </dl>
        </div>
        <div className="grid content-end gap-5">
          <ol className="flex h-40 items-end gap-1.5" aria-label="Hours each month">
            {study.perMonth.map((s, i) => (
              <li key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${MONTHS[i]}: ${hours(s)}`}>
                <span className="text-[10px] text-muted-foreground tabular-nums">{s >= 3600 ? Math.round(s / 3600) : ""}</span>
                <span className={cn("w-full rounded-t-md", i === study.bestMonth ? "bg-primary" : "bg-primary/45")} style={{ height: `${Math.max(s ? 3 : 0, (s / max) * 100)}%` }} />
                <span className="text-[10px] text-muted-foreground">{MONTHS[i].slice(0, 1)}</span>
                <span className="sr-only">
                  {MONTHS[i]}: {hours(s)}
                </span>
              </li>
            ))}
          </ol>
          {study.topCategories.length > 0 && (
            <ul className="grid gap-2" aria-label="Most studied">
              {study.topCategories.map((c) => (
                <li key={c.name} className="grid grid-cols-[minmax(0,8rem)_1fr_auto] items-center gap-3 text-sm">
                  <span className="truncate">{c.name}</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <span className="block h-full rounded-full" style={{ width: `${c.share * 100}%`, backgroundColor: c.color ?? "var(--primary)" }} />
                  </span>
                  <span className="font-medium tabular-nums">{hours(c.seconds)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
        {habits && habits.length > 0 && (
          <Card icon={<HabitsIcon className="size-4" />} title="Habits">
            <ul className="grid gap-3">
              {habits.slice(0, 6).map((h) => {
                const done = h.kind === "units" ? h.unitsDone : h.kept;
                const possible = h.kind === "units" ? h.unitsPossible : h.scheduled;
                const share = possible ? done / possible : 0;
                return (
                  <li key={h.name} className="grid gap-1">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{h.name}</span>
                      <span className="text-muted-foreground tabular-nums">
                        <span className="font-medium text-foreground">{done.toLocaleString()}</span> of {possible.toLocaleString()} {h.kind === "units" ? "done" : h.kind === "avoid" ? "days won" : "days"}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${share * 100}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        {jobs && (
          <Card icon={<JobsIcon className="size-4" />} title="Jobs">
            <dl className="grid grid-cols-4 gap-3">
              <Fact label="Applied" value={String(jobs.applied)} />
              <Fact label="Passed" value={String(jobs.passed)} className="text-status-done" />
              <Fact label="Failed" value={String(jobs.failed)} className={jobs.failed ? "text-destructive" : undefined} />
              <Fact label="Waiting" value={String(jobs.pending)} />
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">Applications with an apply date in {review.year}.</p>
          </Card>
        )}

        {money && (money.income > 0 || money.spending > 0) && (
          <Card icon={<MoneyIcon className="size-4" />} title="Money">
            <dl className="grid grid-cols-3 gap-3">
              <Fact label="Came in" value={formatTaka(money.income, { compact: true })} className="text-status-done" />
              <Fact label="Spent" value={formatTaka(money.spending, { compact: true })} />
              <Fact label={money.net >= 0 ? "Saved" : "Short"} value={formatTaka(Math.abs(money.net), { compact: true })} className={money.net < 0 ? "text-destructive" : undefined} />
            </dl>
            {money.topSpending.length > 0 && (
              <p className="mt-3 text-sm text-muted-foreground">
                Most went to{" "}
                {money.topSpending.slice(0, 3).map((c, i) => (
                  <span key={c.id ?? "none"}>
                    {i > 0 ? (i === Math.min(3, money.topSpending.length) - 1 ? " and " : ", ") : ""}
                    <span className="font-medium text-foreground">{c.name}</span> ({formatTaka(c.poisha, { compact: true })})
                  </span>
                ))}
                .
              </p>
            )}
          </Card>
        )}

        {(notes || review.todosDone !== null) && (
          <Card icon={<NotesIcon className="size-4" />} title="Notes and to-dos">
            <dl className="grid grid-cols-3 gap-3">
              {notes && <Fact label="Notes" value={String(notes.notes)} />}
              {notes && <Fact label="Days written" value={String(notes.daysWritten)} />}
              {review.todosDone !== null && <Fact label="To-dos done" value={String(review.todosDone)} />}
            </dl>
            {notes && notes.top.length > 0 && (
              <p className="mt-3 text-sm">
                <span className="text-muted-foreground">Felt most: </span>
                {notes.top.map((e) => (
                  <span key={e.label} className="mr-3 whitespace-nowrap">
                    {e.emoji} {e.label} <span className="text-muted-foreground tabular-nums">×{e.count}</span>
                  </span>
                ))}
              </p>
            )}
          </Card>
        )}
      </div>

      {study.totalSeconds === 0 && !habits?.length && !jobs?.applied && !notes?.notes && (
        <p className="rounded-3xl border border-dashed p-6 text-center text-sm text-muted-foreground">Nothing recorded in {review.year} yet.</p>
      )}
      <p className="text-center text-xs text-muted-foreground">
        {soFar ? `This year so far. It fills in until 31 December.` : `The whole of ${review.year}.`}
      </p>
    </div>
  );
}

function Card({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="rounded-3xl border bg-card p-5 md:p-6">
      <h2 className="mb-4 flex items-center gap-2 font-heading text-base font-semibold">
        <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-foreground/75">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Fact({ label, value, hint, className }: { label: string; value: string; hint?: string; className?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("truncate text-xl font-semibold tracking-tight tabular-nums", className)}>{value}</dd>
      {hint && <dd className="truncate text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}
