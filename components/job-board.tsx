"use client";

import { useMemo, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building2Icon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  CircleDashedIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  TrophyIcon,
  XCircleIcon,
} from "lucide-react";
import { toast } from "sonner";
import { deleteJob, saveJob } from "@/actions/jobs";
import { PageHeader } from "@/components/page-header";
import { JobsIcon } from "@/components/icons";
import { FieldError } from "@/components/task-fields";
import { Button } from "@/components/ui/button";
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
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<JobStatus, string> = {
  preli: "Preli",
  written: "Written",
  viva: "Viva",
  practical: "Practical",
  not_appeared: "Not Appeared",
};

/** The exam stages, in order. "Not Appeared" sits outside the track. */
const STAGES: JobStatus[] = ["preli", "written", "viva", "practical"];

const RESULT_OPTIONS: { value: "" | JobResult; label: string; icon: typeof CheckCircle2Icon; active: string }[] = [
  { value: "", label: "Pending", icon: CircleDashedIcon, active: "border-status-todo/50 bg-status-todo/10 text-foreground" },
  { value: "pass", label: "Pass", icon: CheckCircle2Icon, active: "border-status-done/50 bg-status-done/12 text-status-done" },
  { value: "fail", label: "Fail", icon: XCircleIcon, active: "border-destructive/40 bg-destructive/10 text-destructive" },
];

type Filter = "all" | JobStatus | "pass" | "fail";

export function JobBoard({ jobs, needsSetup }: { jobs: JobApplication[]; needsSetup: boolean }) {
  const [dialog, setDialog] = useState<{ job?: JobApplication } | null>(null);
  const [deleting, setDeleting] = useState<JobApplication | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();

  const stats = useMemo(() => {
    const passed = jobs.filter((j) => j.result === "pass").length;
    const failed = jobs.filter((j) => j.result === "fail").length;
    return {
      total: jobs.length,
      active: jobs.filter((j) => j.result === null && j.status !== "not_appeared").length,
      passed,
      rate: passed + failed ? Math.round((passed / (passed + failed)) * 100) : null,
    };
  }, [jobs]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter((j) => {
      if (filter === "pass" || filter === "fail") {
        if (j.result !== filter) return false;
      } else if (filter !== "all" && j.status !== filter) return false;
      if (!q) return true;
      return [j.title, j.organization, j.post_name].some((s) => s.toLowerCase().includes(q));
    });
  }, [jobs, filter, query]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: jobs.length, pass: 0, fail: 0 };
    for (const s of JOB_STATUSES) c[s] = 0;
    for (const j of jobs) {
      c[j.status] += 1;
      if (j.result) c[j.result] += 1;
    }
    return c;
  }, [jobs]);

  const remove = (job: JobApplication) =>
    startTransition(async () => {
      const result = await safe(deleteJob(job.id));
      if (result.ok) {
        toast.success("Job deleted");
        setDeleting(null);
      } else toast.error(result.error);
    });

  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: "All" },
    ...JOB_STATUSES.map((s) => ({ value: s as Filter, label: STATUS_LABEL[s] })),
    { value: "pass", label: "Passed" },
    { value: "fail", label: "Failed" },
  ];

  return (
    <div className="grid gap-6">
      <PageHeader
        icon={<JobsIcon className="size-6.5" />}
        eyebrow="Career"
        title="Job applications"
        description="Every application, from apply date to final result."
        actions={
          <Button className="h-10 rounded-xl px-4 shadow-sm shadow-primary/25" onClick={() => setDialog({})} disabled={needsSetup}>
            <PlusIcon /> Add job
          </Button>
        }
      />

      {needsSetup && (
        <div role="alert" className="rounded-2xl border border-status-over/40 bg-status-over/10 p-4 text-sm">
          <p className="font-medium">One-time setup needed</p>
          <p className="mt-1 text-muted-foreground">
            Run <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">supabase/004_jobs.sql</code> in the
            Supabase SQL editor, then reload this page.
          </p>
        </div>
      )}

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile index={0} icon={<JobsIcon className="size-5" />} label="Applied" value={String(stats.total)} featured>
          {stats.total === 1 ? "application" : "applications"} in total
        </StatTile>
        <StatTile index={1} icon={<CircleDashedIcon className="size-4.5" />} label="In progress" value={String(stats.active)}>
          waiting on a result
        </StatTile>
        <StatTile index={2} icon={<TrophyIcon className="size-4.5" />} label="Passed" value={String(stats.passed)}>
          cleared a stage
        </StatTile>
        <StatTile index={3} icon={<CheckCircle2Icon className="size-4.5" />} label="Success rate" value={stats.rate === null ? "–" : `${stats.rate}%`}>
          of decided results
        </StatTile>
      </section>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative lg:w-72">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, organization, post"
            aria-label="Search jobs"
            className="h-10 rounded-xl bg-card pl-9"
          />
        </div>
        <div role="tablist" aria-label="Filter by status" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:pb-0">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              role="tab"
              aria-selected={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                filter === f.value
                  ? "border-primary/40 bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                  : "bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground",
              )}
            >
              {f.label}
              <span className={cn("tabular-nums", filter === f.value ? "opacity-80" : "opacity-60")}>{counts[f.value]}</span>
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState hasJobs={jobs.length > 0} onAdd={() => setDialog({})} disabled={needsSetup} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {shown.map((job, i) => (
            <JobCard key={job.id} job={job} index={i} onEdit={() => setDialog({ job })} onDelete={() => setDeleting(job)} />
          ))}
        </ul>
      )}

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] gap-0 overflow-y-auto p-0 sm:max-w-xl">
          {dialog && <JobForm key={dialog.job?.id ?? "new"} job={dialog.job} onDone={() => setDialog(null)} />}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this job?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting ? `“${deleting.title}” at ${deleting.organization} will be removed. This can't be undone.` : ""}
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

function StatTile({
  icon,
  label,
  value,
  featured,
  index,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  featured?: boolean;
  index: number;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{ "--i": index } as React.CSSProperties}
      className={cn(
        "enter lift relative overflow-hidden rounded-2xl border bg-card p-4 shadow-xs",
        featured && "sheen border-primary/25 bg-gradient-to-br from-primary/[0.09] via-card to-card",
      )}
    >
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className={cn("flex size-7 items-center justify-center rounded-lg", featured ? "bg-primary/12 text-primary" : "bg-muted text-foreground/70")}>
          {icon}
        </span>
        {label}
      </div>
      <p className="mt-2.5 text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">{value}</p>
      <p className="mt-1 truncate text-xs text-muted-foreground">{children}</p>
    </div>
  );
}

function JobCard({ job, index, onEdit, onDelete }: { job: JobApplication; index: number; onEdit: () => void; onDelete: () => void }) {
  const days = diffDays(todayStr(), job.apply_date);
  const ago = days === 0 ? "today" : days === 1 ? "yesterday" : days > 0 ? `${days} days ago` : `in ${-days} days`;

  return (
    <li
      style={{ "--i": index } as React.CSSProperties}
      className="enter lift group relative flex flex-col gap-4 overflow-hidden rounded-2xl border bg-card p-4 shadow-xs hover:border-primary/30"
    >
      <span
        className={cn(
          "absolute inset-y-0 left-0 w-1",
          job.result === "pass" ? "bg-status-done" : job.result === "fail" ? "bg-destructive" : "bg-primary/60",
        )}
        aria-hidden="true"
      />
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 text-base font-semibold text-primary uppercase ring-1 ring-primary/15">
          {job.organization.trim().charAt(0) || "?"}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold" title={job.title}>
            {job.title}
          </h3>
          <p className="flex items-center gap-1.5 truncate text-sm text-muted-foreground">
            <Building2Icon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{job.organization}</span>
          </p>
          <p className="mt-0.5 truncate text-sm">{job.post_name}</p>
        </div>
        <div className="flex shrink-0 items-center opacity-100 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
          <Button size="icon-sm" variant="ghost" onClick={onEdit} aria-label={`Edit ${job.title}`}>
            <PencilIcon />
          </Button>
          <Button size="icon-sm" variant="ghost" onClick={onDelete} aria-label={`Delete ${job.title}`} className="hover:text-destructive">
            <Trash2Icon />
          </Button>
        </div>
      </div>

      <StageTrack status={job.status} result={job.result} />

      <div className="flex flex-wrap items-center gap-2 border-t pt-3 text-xs">
        <span className="inline-flex items-center gap-1.5 text-muted-foreground" title={formatDate(job.apply_date, "EEEE, d MMMM yyyy")}>
          <CalendarDaysIcon className="size-3.5" aria-hidden="true" />
          Applied {formatDate(job.apply_date, "d MMM yyyy")} · {ago}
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
    <div className="enter flex flex-col items-center rounded-3xl border border-dashed bg-card/50 px-6 py-14 text-center">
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

function JobForm({ job, onDone }: { job: JobApplication | undefined; onDone: () => void }) {
  const isEdit = Boolean(job);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, control, formState, setError, getValues } = useForm<JobFormInput, unknown, JobFormValues>({
    resolver: zodResolver(jobSchema),
    defaultValues: {
      title: job?.title ?? "",
      organization: job?.organization ?? "",
      postName: job?.post_name ?? "",
      grade: job?.grade ? String(job.grade) : "",
      applyDate: job?.apply_date ?? todayStr(),
      status: job?.status ?? "preli",
      result: job?.result ?? "",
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
      <div className="flex items-start gap-3 border-b bg-gradient-to-b from-primary/[0.06] to-transparent px-5 pt-5 pb-4 pr-12">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
          {isEdit ? <PencilIcon className="size-4.5" /> : <JobsIcon className="size-5.5" />}
        </span>
        <div className="min-w-0">
          <DialogTitle className="text-lg font-semibold">{isEdit ? "Edit job" : "New job application"}</DialogTitle>
          <DialogDescription>{isEdit ? "Update the stage and result as you go." : "Where did you apply, and for what?"}</DialogDescription>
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

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="job-org">Organization name</Label>
            <Input id="job-org" maxLength={160} className="h-10" placeholder="e.g. Bangladesh Bank" aria-invalid={Boolean(errors.organization)} {...register("organization")} />
            <FieldError message={errors.organization?.message} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="job-post">Post name</Label>
            <Input id="job-post" maxLength={160} className="h-10" placeholder="e.g. Assistant Director" aria-invalid={Boolean(errors.postName)} {...register("postName")} />
            <FieldError message={errors.postName?.message} />
          </div>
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
