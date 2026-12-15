"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building2Icon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleDashedIcon,
  CopyIcon,
  ExternalLinkIcon,
  GraduationCapIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  XCircleIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";
import { deleteJob, saveJob } from "@/actions/jobs";
import { PageHeader } from "@/components/page-header";
import { JobsIcon } from "@/components/icons";
import { JobTabs } from "@/components/job-stats";
import { FieldError } from "@/components/task-fields";
import { Button, buttonVariants } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { JOB_GRADES, JOB_STATUSES, jobSchema, type JobFormInput, type JobFormValues } from "@/lib/validation";
import type { JobApplication, JobResult, JobStatus } from "@/lib/database.types";
import { diffDays, formatDate, todayStr } from "@/lib/dates";
import { JOBS_PAGE_SIZE, JOB_STAGES, JOB_STATUS_LABEL, URGENCY_CLASS, countdownLabel, daysUntil, jobCode, urgencyOf } from "@/lib/job-meta";
import type { JobFilters, JobView, JobsPage, UpcomingExam } from "@/lib/jobs";
import { Textarea } from "@/components/ui/textarea";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";
import { formatMinutes } from "@/lib/time";

const STATUS_LABEL = JOB_STATUS_LABEL;
const STAGES = JOB_STAGES;

const RESULT_OPTIONS: { value: "" | JobResult; label: string; icon: typeof CheckCircle2Icon; active: string }[] = [
  { value: "", label: "Pending", icon: CircleDashedIcon, active: "border-status-todo/50 bg-status-todo/10 text-foreground" },
  { value: "pass", label: "Pass", icon: CheckCircle2Icon, active: "border-status-done/50 bg-status-done/12 text-status-done" },
  { value: "fail", label: "Fail", icon: XCircleIcon, active: "border-destructive/40 bg-destructive/10 text-destructive" },
];

const GRADE_OPTIONS = [...JOB_GRADES.map((g) => ({ value: String(g), label: `Grade ${g}` })), { value: "none", label: "No grade" }];

/**
 * The Jobs page. Filters, search and the page live in the URL (?q=&view=&grade=&page=),
 * so the server sends one page at a time and links can be shared or bookmarked.
 */
export function JobBoard({ data, filters }: { data: JobsPage; filters: JobFilters }) {
  const { jobs, summary, setup } = data;
  const needsSetup = setup === "table";
  const router = useRouter();
  const [navigating, startNavigation] = useTransition();
  const [dialog, setDialog] = useState<{ job?: JobApplication } | null>(null);
  const [deleting, setDeleting] = useState<JobApplication | null>(null);
  const [query, setQuery] = useState(filters.q);
  const [pending, startTransition] = useTransition();

  const hrefFor = (next: Partial<JobFilters>) => {
    const f = { ...filters, page: 1, ...next };
    const params = new URLSearchParams();
    if (f.q) params.set("q", f.q);
    if (f.view) params.set("view", f.view);
    if (f.grade) params.set("grade", f.grade);
    if (f.page > 1) params.set("page", String(f.page));
    const qs = params.toString();
    return qs ? `/jobs?${qs}` : "/jobs";
  };
  const go = (next: Partial<JobFilters>) => startNavigation(() => router.replace(hrefFor(next), { scroll: false }));

  // Search as you type, a moment after the last key.
  useEffect(() => {
    const q = query.trim();
    if (q === filters.q) return;
    const id = setTimeout(() => startNavigation(() => router.replace(hrefFor({ q }), { scroll: false })), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const remove = (job: JobApplication) =>
    startTransition(async () => {
      const result = await safe(deleteJob(job.id));
      if (result.ok) {
        toast.success("Job deleted");
        setDeleting(null);
      } else toast.error(result.error);
    });

  const decided = summary.passed + summary.failed;
  const rate = decided ? Math.round((summary.passed / decided) * 100) : null;
  const filtered = Boolean(filters.q || filters.view || filters.grade);

  const withoutFail = summary.total - summary.failed;
  // Descending (latest applied first) is the default. Only "All" shows failed jobs.
  const chips: { value: JobView; label: string; count: number }[] = [
    { value: "asc", label: "Ascending", count: withoutFail },
    { value: "", label: "Descending", count: withoutFail },
    { value: "exam", label: "Exam date", count: summary.withExam },
    { value: "nofail", label: "Without fail", count: withoutFail },
    { value: "all", label: "All", count: summary.total },
  ];

  return (
    <div className="grid gap-6">
      <PageHeader
        icon={<JobsIcon className="size-6.5" />}
        eyebrow="Career"
        title="Job applications"
        description="Every application, from apply date to final result."
        actions={
          <Button className="h-10 rounded-xl px-4" onClick={() => setDialog({})} disabled={needsSetup}>
            <PlusIcon /> Add job
          </Button>
        }
      />

      <JobTabs active="list" />

      {setup !== "ok" && (
        <div role="alert" className="rounded-2xl border border-status-over/40 bg-status-over/10 p-4 text-sm">
          <p className="font-medium">{needsSetup ? "One-time setup needed" : "One more database step"}</p>
          <p className="mt-1 text-muted-foreground">
            Run{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
              {needsSetup ? "supabase/004_jobs.sql" : "supabase/006_job_serial.sql"}
            </code>{" "}
            in the Supabase SQL editor, then reload this page.
            {!needsSetup && " It adds job codes (Job#1, Job#2, …), exam dates, circular links and notes."}
          </p>
        </div>
      )}

      {/* The ledger: every application, and how they're going */}
      <section aria-label="Summary" className="grid grid-cols-3 overflow-hidden rounded-3xl border bg-card lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <div className="col-span-3 p-5 md:p-6 lg:col-span-1">
          <p className="text-sm text-muted-foreground">Applied</p>
          <p className="mt-2 font-heading text-5xl leading-none font-semibold tracking-[-0.04em] tabular-nums">{summary.total}</p>
          <p className="mt-3 text-xs text-muted-foreground tabular-nums">
            {summary.total === 1 ? "Application" : "Applications"} in total, {summary.failed} not cleared
          </p>
        </div>
        <Figure label="In progress" value={String(summary.active)}>
          Waiting on a result
        </Figure>
        <Figure label="Passed" value={String(summary.passed)} className="border-l text-status-done">
          Cleared a stage
        </Figure>
        <Figure label="Success rate" value={rate === null ? "–" : `${rate}%`} className="border-l">
          Of decided results
        </Figure>
      </section>

      {summary.total > 0 && (
        <div className="grid gap-3 lg:grid-cols-3">
          <UpcomingExams exams={data.upcoming} className="lg:col-span-2" />
          <Pipeline byStatus={summary.byStatus} />
        </div>
      )}

      <div className="grid min-w-0 gap-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1 sm:max-w-sm">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Job#12, title, organization, post"
              aria-label="Search jobs by code or text"
              className="h-10 rounded-xl bg-card pl-9"
            />
          </div>
          <NativeSelect
            aria-label="Filter by grade"
            value={filters.grade}
            onChange={(e) => go({ grade: e.target.value })}
            className="sm:w-48 [&_select]:h-10 [&_select]:rounded-xl [&_select]:bg-card"
          >
            <option value="">All grades</option>
            {GRADE_OPTIONS.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label} ({summary.byGrade[g.value] ?? 0})
              </option>
            ))}
          </NativeSelect>
          {filtered && (
            <Button
              variant="ghost"
              className="h-10 rounded-xl text-muted-foreground"
              onClick={() => {
                setQuery("");
                go({ q: "", view: "", grade: "" });
              }}
            >
              <XIcon /> Clear filters
            </Button>
          )}
        </div>
        <div role="tablist" aria-label="Show jobs" className="-mx-1 flex min-w-0 gap-1.5 overflow-x-auto px-1 pb-1">
          {chips.map((f) => (
            <button
              key={f.value || "desc"}
              type="button"
              role="tab"
              aria-selected={filters.view === f.value}
              onClick={() => go({ view: f.value })}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                filters.view === f.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground",
              )}
            >
              {f.label}
              <span className={cn("tabular-nums", filters.view === f.value ? "opacity-80" : "opacity-60")}>{f.count}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={cn("grid gap-4 transition-opacity duration-200", navigating && "pointer-events-none opacity-60")} aria-busy={navigating}>
        {jobs.length === 0 ? (
          <EmptyState hasJobs={summary.total > 0} onAdd={() => setDialog({})} disabled={needsSetup} />
        ) : (
          <>
            <p className="text-xs text-muted-foreground tabular-nums">
              {filtered ? `${data.total} ${data.total === 1 ? "match" : "matches"}` : `${data.total} ${data.total === 1 ? "job" : "jobs"}`}
              {data.pageCount > 1 &&
                `, showing ${(data.page - 1) * JOBS_PAGE_SIZE + 1}–${Math.min(data.page * JOBS_PAGE_SIZE, data.total)}`}
            </p>
            <ul className="grid gap-3 md:grid-cols-2">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} onEdit={() => setDialog({ job })} onDelete={() => setDeleting(job)} />
              ))}
            </ul>
            {data.pageCount > 1 && <Pagination page={data.page} pageCount={data.pageCount} hrefFor={(page) => hrefFor({ page })} />}
          </>
        )}
      </div>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] gap-0 overflow-y-auto p-0 sm:max-w-xl">
          {dialog && <JobForm key={dialog.job?.id ?? "new"} job={dialog.job} postNoReady={data.postNoReady} prepCategories={data.prepCategories ?? []} onDone={() => setDialog(null)} />}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this job?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting
                ? `${deleting.serial ? `${jobCode(deleting.serial)}: ` : ""}“${deleting.title}” at ${deleting.organization} will be removed. This can’t be undone.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={pending} onClick={() => deleting && remove(deleting)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Page numbers around the current one, with gaps: 1 … 4 5 6 … 12. */
function pageItems(page: number, pageCount: number): (number | "gap")[] {
  const items: (number | "gap")[] = [];
  for (let p = 1; p <= pageCount; p++) {
    if (p === 1 || p === pageCount || Math.abs(p - page) <= 1) items.push(p);
    else if (items.at(-1) !== "gap") items.push("gap");
  }
  return items;
}

function Pagination({ page, pageCount, hrefFor }: { page: number; pageCount: number; hrefFor: (page: number) => string }) {
  const step = cn(buttonVariants({ variant: "outline" }), "h-10 gap-1 rounded-xl px-3");
  const disabled = "pointer-events-none opacity-50";
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-center gap-1.5 pt-2">
      <Link href={hrefFor(page - 1)} scroll={false} className={cn(step, page === 1 && disabled)} aria-disabled={page === 1} tabIndex={page === 1 ? -1 : undefined}>
        <ChevronLeftIcon /> <span className="hidden sm:inline">Previous</span>
      </Link>
      {pageItems(page, pageCount).map((item, i) =>
        item === "gap" ? (
          <span key={`gap-${i}`} className="px-1 text-muted-foreground" aria-hidden="true">
            …
          </span>
        ) : (
          <Link
            key={item}
            href={hrefFor(item)}
            scroll={false}
            aria-current={item === page ? "page" : undefined}
            className={cn(buttonVariants({ variant: item === page ? "default" : "ghost" }), "size-10 rounded-xl p-0 tabular-nums")}
          >
            {item}
          </Link>
        ),
      )}
      <Link
        href={hrefFor(page + 1)}
        scroll={false}
        className={cn(step, page === pageCount && disabled)}
        aria-disabled={page === pageCount}
        tabIndex={page === pageCount ? -1 : undefined}
      >
        <span className="hidden sm:inline">Next</span> <ChevronRightIcon />
      </Link>
    </nav>
  );
}

function Figure({ label, value, className, children }: { label: string; value: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col border-t p-3 sm:p-5 md:p-6 lg:border-t-0 lg:border-l", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{children}</p>
    </div>
  );
}

/** A timeline of the exams still ahead, nearest first, with countdowns. */
export function UpcomingExams({ exams, className, action, stacked }: { exams: UpcomingExam[]; className?: string; action?: React.ReactNode; stacked?: boolean }) {
  return (
    <section
      aria-label="Upcoming exams"
      className={cn("rounded-3xl border bg-card p-5 md:p-6", className)}
    >
      <div className="flex items-center gap-2 font-heading text-base font-semibold">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary/12 text-primary">
          <GraduationCapIcon className="size-4" />
        </span>
        Upcoming exams
        <span className="ml-auto text-xs font-normal text-muted-foreground">{action ?? (exams.length ? "Nearest first" : "")}</span>
      </div>
      {exams.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          No exam dates yet. Edit a job and set <span className="font-medium text-foreground">Next exam date</span> to get a countdown here.
        </p>
      ) : (
        <ol className={cn("mt-4 grid grid-cols-1 gap-2.5", !stacked && "sm:grid-cols-2")}>
          {exams.map((j) => {
            const tone = URGENCY_CLASS[urgencyOf(j.daysLeft)];
            return (
              <li key={j.id} className="flex min-w-0 items-center gap-3 rounded-2xl border p-3">
                <div className={cn("flex w-14 shrink-0 flex-col items-center rounded-xl py-1.5", tone.chip)}>
                  {j.daysLeft === 0 ? (
                    <span className="text-sm font-bold">Today</span>
                  ) : (
                    <>
                      <span className="text-xl leading-none font-bold tabular-nums">{j.daysLeft}</span>
                      <span className="mt-0.5 text-[11px]">{j.daysLeft === 1 ? "day" : "days"}</span>
                    </>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold" title={j.title}>
                    {j.organization}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {j.serial ? <span className="mr-1.5 font-mono">{jobCode(j.serial)}</span> : null}
                    {j.post_name}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {STATUS_LABEL[j.status]} on {formatDate(j.exam_date!, "EEE, d MMM yyyy")}
                  </p>
                  {j.prep && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs">
                      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: j.prep.color ?? "var(--primary)" }} aria-hidden="true" />
                      <span className="truncate">
                        <span className="font-medium">{j.prep.name}</span>
                        <span className="text-muted-foreground">: </span>
                        <span className={cn("font-medium tabular-nums", j.prep.weekSeconds === 0 && "text-destructive")}>
                          {j.prep.weekSeconds >= 60 ? formatMinutes(Math.round(j.prep.weekSeconds / 60)) : "nothing"}
                        </span>
                        <span className="text-muted-foreground"> studied this week</span>
                      </span>
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** How many applications sit at each stage, as one stacked bar. */
function Pipeline({ byStatus }: { byStatus: Record<JobStatus, number> }) {
  const rows = [
    ...STAGES.map((s, i) => ({ key: s, label: STATUS_LABEL[s], color: `color-mix(in oklch, var(--primary) ${[45, 62, 80, 100][i]}%, var(--card))` })),
    { key: "not_appeared" as JobStatus, label: STATUS_LABEL.not_appeared, color: "var(--status-todo)" },
  ].map((r) => ({ ...r, count: byStatus[r.key] }));

  return (
    <section aria-label="Pipeline" className="rounded-3xl border bg-card p-5 md:p-6">
      <div className="flex items-center gap-2 font-heading text-base font-semibold">
        <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-foreground/75">
          <JobsIcon className="size-4" />
        </span>
        Pipeline
      </div>
      <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        {rows.map((r) =>
          r.count ? <div key={r.key} className="bar-grow-x h-full" style={{ flexGrow: r.count, backgroundColor: r.color }} /> : null,
        )}
      </div>
      <ul className="mt-3 grid gap-1.5">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-2 text-xs">
            <span className="size-2.5 rounded-[3px]" style={{ backgroundColor: r.color }} aria-hidden="true" />
            <span className="flex-1">{r.label}</span>
            <span className="font-medium tabular-nums">{r.count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function JobCard({ job, onEdit, onDelete }: { job: JobApplication; onEdit: () => void; onDelete: () => void }) {
  const days = diffDays(todayStr(), job.apply_date);
  const ago = days === 0 ? "today" : days === 1 ? "yesterday" : days > 0 ? `${days} days ago` : `in ${-days} days`;

  return (
    <li
      className="group relative flex flex-col gap-4 overflow-hidden rounded-2xl border bg-card p-4 transition-colors hover:border-foreground/20"
    >
      <span
        className={cn(
          "absolute inset-y-0 left-0 w-1",
          job.result === "pass" ? "bg-status-done" : job.result === "fail" ? "bg-destructive" : "bg-primary/60",
        )}
        aria-hidden="true"
      />
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-heading text-lg font-semibold text-primary">
          {job.organization.trim().charAt(0).toUpperCase() || "?"}
        </span>
        <div className="min-w-0 flex-1">
          {job.serial > 0 && <CopyJobId code={jobCode(job.serial)} />}
          <h3 className="truncate font-semibold" title={job.title}>
            {job.title}
          </h3>
          <p className="flex items-center gap-1.5 truncate text-sm text-muted-foreground">
            <Building2Icon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{job.organization}</span>
          </p>
          <p className="mt-0.5 truncate text-sm">
            {job.post_name}
            {job.post_no ? <span className="text-muted-foreground">, Post No. {job.post_no}</span> : null}
          </p>
        </div>
        <div className="flex shrink-0 items-center">
          {job.circular_url && (
            <a
              href={job.circular_url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open the circular for ${job.title}`}
              title="Open circular"
              className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-primary/10 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <ExternalLinkIcon className="size-4" />
            </a>
          )}
          <span className="flex items-center opacity-100 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
          <Button size="icon-sm" variant="ghost" onClick={onEdit} aria-label={`Edit ${job.title}`}>
            <PencilIcon />
          </Button>
          <Button size="icon-sm" variant="ghost" onClick={onDelete} aria-label={`Delete ${job.title}`} className="hover:text-destructive">
            <Trash2Icon />
          </Button>
          </span>
        </div>
      </div>

      <StageTrack status={job.status} result={job.result} />

      {(job.exam_date || job.notes) && (
        <div className="grid gap-2">
          {job.exam_date && <ExamChip date={job.exam_date} status={job.status} decided={job.result !== null} />}
          {job.notes && <p className="line-clamp-2 text-xs text-muted-foreground" title={job.notes}>{job.notes}</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t pt-3 text-xs">
        <span className="inline-flex items-center gap-1.5 text-muted-foreground" title={formatDate(job.apply_date, "EEEE, d MMMM yyyy")}>
          <CalendarDaysIcon className="size-3.5" aria-hidden="true" />
          Applied {formatDate(job.apply_date, "d MMM yyyy")}, {ago}
        </span>
        <span className="ml-auto flex items-center gap-1.5">
          {job.grade !== null && (
            <span className="rounded-full border bg-muted/60 px-2 py-0.5 font-medium tabular-nums">Grade {job.grade}</span>
          )}
          <ResultBadge result={job.result} />
        </span>
      </div>
    </li>
  );
}

/** "Written exam in 5 days" (colored by urgency), or a quiet past date. */
function ExamChip({ date, status, decided }: { date: string; status: JobStatus; decided: boolean }) {
  const daysLeft = daysUntil(date, todayStr());
  const what = status === "not_appeared" ? "Exam" : `${STATUS_LABEL[status]} exam`;
  if (daysLeft < 0 || decided) {
    return (
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <GraduationCapIcon className="size-3.5" aria-hidden="true" />
        {what} {daysLeft < 0 ? "was" : "on"} {formatDate(date, "d MMM yyyy")}
      </p>
    );
  }
  const tone = URGENCY_CLASS[urgencyOf(daysLeft)];
  return (
    <p className={cn("flex w-fit items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium", tone.chip)}>
      <GraduationCapIcon className="size-3.5" aria-hidden="true" />
      {what} {countdownLabel(daysLeft).toLowerCase()}
      <span className="font-normal opacity-80">· {formatDate(date, "EEE, d MMM")}</span>
    </p>
  );
}

function ResultBadge({ result }: { result: JobResult | null }) {
  const opt = RESULT_OPTIONS.find((o) => o.value === (result ?? ""))!;
  const Icon = opt.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium",
        result === "pass" && "bg-status-done/12 text-status-done",
        result === "fail" && "bg-destructive/10 text-destructive",
        result === null && "bg-muted text-muted-foreground",
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {opt.label}
    </span>
  );
}

/** Preli → Written → Viva → Practical, filled up to the current stage. */
function StageTrack({ status, result }: { status: JobStatus; result: JobResult | null }) {
  if (status === "not_appeared") {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-dashed bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        <CircleDashedIcon className="size-4" aria-hidden="true" /> Not appeared in any exam
      </p>
    );
  }
  const current = STAGES.indexOf(status);
  const tone = result === "pass" ? "done" : result === "fail" ? "fail" : "active";
  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label={`Stage: ${STATUS_LABEL[status]}${result ? `, ${result}` : ""}`}>
      {STAGES.map((stage, i) => {
        const reached = i <= current;
        const isCurrent = i === current;
        return (
          <li key={stage} className="grid gap-1.5" aria-current={isCurrent ? "step" : undefined}>
            <span className="h-1.5 overflow-hidden rounded-full bg-muted">
              <span
                className={cn(
                  "block h-full origin-left rounded-full transition-transform duration-700 ease-out",
                  reached ? "scale-x-100" : "scale-x-0",
                  isCurrent && tone === "done" && "bg-status-done",
                  isCurrent && tone === "fail" && "bg-destructive",
                  isCurrent && tone === "active" && "bg-primary",
                  !isCurrent && reached && "bg-primary/45",
                )}
              />
            </span>
            <span className={cn("text-[11px]", isCurrent ? "font-semibold text-foreground" : reached ? "text-muted-foreground" : "text-muted-foreground/60")}>
              {STATUS_LABEL[stage]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function EmptyState({ hasJobs, onAdd, disabled }: { hasJobs: boolean; onAdd: () => void; disabled: boolean }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed px-6 py-14 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <JobsIcon className="size-7" />
      </span>
      <p className="mt-4 font-medium">{hasJobs ? "No jobs match" : "No applications yet"}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {hasJobs ? "Try another filter or search." : "Add the jobs you apply for and follow each one through Preli, Written, Viva and Practical."}
      </p>
      {!hasJobs && (
        <Button className="mt-5 h-10 rounded-xl px-4" onClick={onAdd} disabled={disabled}>
          <PlusIcon /> Add your first job
        </Button>
      )}
    </div>
  );
}

function JobForm({
  job,
  postNoReady,
  prepCategories,
  onDone,
}: {
  job: JobApplication | undefined;
  postNoReady: boolean;
  prepCategories: JobsPage["prepCategories"];
  onDone: () => void;
}) {
  const isEdit = Boolean(job);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, control, formState, setError, getValues } = useForm<JobFormInput, unknown, JobFormValues>({
    resolver: zodResolver(jobSchema),
    defaultValues: {
      title: job?.title ?? "",
      organization: job?.organization ?? "",
      postName: job?.post_name ?? "",
      postNo: job?.post_no ?? "",
      prepCategoryId: job?.prep_category_id ?? "",
      grade: job?.grade ? String(job.grade) : "",
      applyDate: job?.apply_date ?? todayStr(),
      status: job?.status ?? "preli",
      result: job?.result ?? "",
      examDate: job?.exam_date ?? "",
      circularUrl: job?.circular_url ?? "",
      notes: job?.notes ?? "",
    },
  });
  const status = useWatch({ control, name: "status" });
  const result = useWatch({ control, name: "result" });
  const errors = formState.errors;

  const submit = handleSubmit(() =>
    startTransition(async () => {
      const res = await safe(saveJob(job?.id ?? null, getValues()));
      if (res.ok) {
        toast.success(isEdit ? "Job saved" : "Job added");
        onDone();
      } else {
        toast.error(res.error);
        for (const [field, message] of Object.entries(res.fieldErrors ?? {})) {
          setError(field as keyof JobFormInput, { message });
        }
      }
    }),
  );

  const chip =
    "flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 text-sm text-muted-foreground transition-all duration-200 hover:bg-muted/60 has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex items-start gap-3 border-b px-5 pt-5 pb-4 pr-12">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
          {isEdit ? <PencilIcon className="size-4.5" /> : <JobsIcon className="size-5.5" />}
        </span>
        <div className="min-w-0">
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
            {isEdit ? "Edit job" : "New job application"}
            {job?.serial ? (
              <span className="rounded-md border border-primary/20 bg-primary/[0.07] px-1.5 py-0.5 font-mono text-xs font-semibold text-primary">
                {jobCode(job.serial)}
              </span>
            ) : null}
          </DialogTitle>
          <DialogDescription>
            {isEdit ? "Update the stage and result as you go." : "Where did you apply, and for what? A code like Job#12 is added automatically."}
          </DialogDescription>
        </div>
      </div>

      <div className="grid gap-5 p-5">
        <div className="grid gap-1.5">
          <Label htmlFor="job-title">Title</Label>
          <Input
            id="job-title"
            autoFocus={!isEdit}
            maxLength={160}
            placeholder="e.g. 46th BCS circular"
            className="h-11 text-base"
            aria-invalid={Boolean(errors.title)}
            {...register("title")}
          />
          <FieldError message={errors.title?.message} />
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="job-org">Organization name</Label>
          <Input id="job-org" maxLength={160} className="h-10" placeholder="e.g. Bangladesh Bank" aria-invalid={Boolean(errors.organization)} {...register("organization")} />
          <FieldError message={errors.organization?.message} />
        </div>

        <div className={cn("grid gap-4", postNoReady && "sm:grid-cols-[minmax(0,1fr)_10rem]")}>
          <div className="grid gap-1.5">
            <Label htmlFor="job-post">Post name</Label>
            <Input id="job-post" maxLength={160} className="h-10" placeholder="e.g. Assistant Director" aria-invalid={Boolean(errors.postName)} {...register("postName")} />
            <FieldError message={errors.postName?.message} />
          </div>
          {postNoReady && (
            <div className="grid gap-1.5">
              <Label htmlFor="job-post-no">Post No.</Label>
              <Input id="job-post-no" maxLength={40} className="h-10" placeholder="e.g. 12" aria-invalid={Boolean(errors.postNo)} {...register("postNo")} />
              <FieldError message={errors.postNo?.message} />
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="job-grade">Grade</Label>
            <NativeSelect id="job-grade" aria-invalid={Boolean(errors.grade)} {...register("grade")}>
              <option value="">No grade</option>
              {JOB_GRADES.map((g) => (
                <option key={g} value={g}>
                  Grade {g}
                </option>
              ))}
            </NativeSelect>
            <FieldError message={errors.grade?.message} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="job-date">Apply date</Label>
            <Controller
              control={control}
              name="applyDate"
              render={({ field }) => (
                <DatePicker id="job-date" value={field.value} onChange={field.onChange} invalid={Boolean(errors.applyDate)} />
              )}
            />
            <FieldError message={errors.applyDate?.message} />
          </div>
        </div>

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Status</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {JOB_STATUSES.map((s) => (
              <label
                key={s}
                className={cn(
                  chip,
                  s === "not_appeared" && "col-span-2 sm:col-span-1",
                  status === s && "border-primary/50 bg-primary/10 font-medium text-foreground shadow-xs",
                )}
              >
                <input type="radio" value={s} className="sr-only" {...register("status")} />
                {STATUS_LABEL[s]}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Result</legend>
          <div className="grid grid-cols-3 gap-2">
            {RESULT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              return (
                <label key={opt.label} className={cn(chip, result === opt.value && cn("font-medium", opt.active))}>
                  <input type="radio" value={opt.value} className="sr-only" {...register("result")} />
                  <Icon className="size-4" aria-hidden="true" />
                  {opt.label}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="grid gap-4 rounded-2xl border border-primary/20 bg-primary/[0.03] p-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="job-exam-date">Next exam date</Label>
            <Controller
              control={control}
              name="examDate"
              render={({ field }) => (
                <DatePicker
                  id="job-exam-date"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  placeholder="Not announced yet"
                  clearable
                  invalid={Boolean(errors.examDate)}
                />
              )}
            />
            <p className="text-xs text-muted-foreground">Shows a countdown here and on Today.</p>
            <FieldError message={errors.examDate?.message} />
          </div>
          <div className="grid content-start gap-1.5">
            <Label htmlFor="job-circular">Circular link</Label>
            <Input
              id="job-circular"
              type="url"
              inputMode="url"
              maxLength={500}
              placeholder="https://bpsc.gov.bd/…"
              className="h-10"
              aria-invalid={Boolean(errors.circularUrl)}
              {...register("circularUrl")}
            />
            <p className="text-xs text-muted-foreground">Dates change: keep the official notice one tap away.</p>
            <FieldError message={errors.circularUrl?.message} />
          </div>
          {prepCategories.length > 0 && (
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="job-prep">Study category for this exam</Label>
              <NativeSelect id="job-prep" {...register("prepCategoryId")}>
                <option value="">None</option>
                {prepCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
              <p className="text-xs text-muted-foreground">Today then shows this week&apos;s study time for it next to the countdown.</p>
            </div>
          )}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="job-notes">Notes</Label>
          <Textarea
            id="job-notes"
            rows={3}
            maxLength={1000}
            placeholder="Exam centre, roll number, syllabus focus, admit card reminder…"
            aria-invalid={Boolean(errors.notes)}
            {...register("notes")}
          />
          <FieldError message={errors.notes?.message} />
        </div>
      </div>

      <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t bg-popover/95 px-5 py-3.5 backdrop-blur">
        <Button type="button" variant="outline" className="h-10 px-4" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 px-5" disabled={pending}>
          {pending ? "Saving…" : isEdit ? "Save changes" : "Add job"}
        </Button>
      </div>
    </form>
  );
}

/** The job's code (Job#12) with a button that copies it. */
function CopyJobId({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success(`Copied ${code}`);
    } catch {
      toast.error("Couldn't copy. Select the code and copy it instead.");
    }
  };

  return (
    <span className="mb-1 inline-flex items-center gap-0.5">
      <span className="inline-flex rounded-md border border-primary/20 bg-primary/[0.07] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary select-all">
        {code}
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? `${code} copied` : `Copy ${code}`}
        title={copied ? "Copied" : "Copy Job ID"}
        className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-primary/10 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {copied ? <CheckIcon className="size-3.5 text-status-done" /> : <CopyIcon className="size-3.5" />}
      </button>
    </span>
  );
}
