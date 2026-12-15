import Link from "next/link";
import { JOB_STATUS_LABEL, type JobStats } from "@/lib/job-meta";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Applications | Stats, under the Jobs header. */
export function JobTabs({ active }: { active: "list" | "stats" }) {
  const tab = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      scroll={false}
      aria-current={on ? "page" : undefined}
      className={cn(
        "flex h-8 items-center rounded-lg px-3.5 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
        on && "bg-background font-medium text-foreground shadow-xs",
      )}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Jobs" className="w-fit">
      <div className="inline-flex gap-1 rounded-xl bg-muted p-1">
        {tab("/jobs", "Applications", active === "list")}
        {tab("/jobs?tab=stats", "Stats", active === "stats")}
      </div>
    </nav>
  );
}

const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

/** The Stats tab: how applications went, where they failed, and where they came from. */
export function JobStatsView({ stats }: { stats: JobStats }) {
  if (stats.total === 0) {
    return (
      <div className="rounded-3xl border border-dashed px-6 py-14 text-center text-sm text-muted-foreground">
        Add a few applications and their stats will show here.
      </div>
    );
  }
  const totalFailed = stats.failed;
  const maxMonth = Math.max(1, ...stats.perMonth.map((m) => m.count));

  return (
    <div className="grid gap-6">
      <section aria-label="Totals" className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border bg-border sm:grid-cols-3 lg:grid-cols-6">
        <Figure label="Applied" value={stats.total} />
        <Figure label="Pending" value={stats.pending} hint="Waiting on a result" />
        <Figure label="Passed" value={stats.passed} tone="text-status-done" />
        <Figure label="Failed" value={stats.failed} tone="text-destructive" />
        <Figure label="Not appeared" value={stats.notAppeared} />
        <Figure label="Success rate" value={stats.successRate === null ? "–" : `${Math.round(stats.successRate * 100)}%`} hint="Of decided results" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Where I failed" description={totalFailed ? `${totalFailed} failed in all, by the stage it ended at.` : "No failed applications yet."}>
          <ul className="grid gap-3">
            {stats.failedAt.map((f) => (
              <Bar key={f.status} label={JOB_STATUS_LABEL[f.status]} value={f.count} share={pct(f.count, totalFailed)} tone="bg-destructive/80" />
            ))}
          </ul>
        </Card>

        <Card title="How far applications got" description="Reached each stage, counting later stages and passes.">
          <ul className="grid gap-3">
            {stats.reached.map((r) => (
              <Bar key={r.status} label={JOB_STATUS_LABEL[r.status]} value={r.count} share={pct(r.count, stats.total)} tone="bg-primary" />
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Applications per month" description={`The last 12 months. ${stats.upcomingExams} ${stats.upcomingExams === 1 ? "exam" : "exams"} coming up, ${stats.examsThisMonth} this month.`}>
        <ol className="grid h-40 grid-cols-12 items-end gap-1.5" aria-label="Applications per month">
          {stats.perMonth.map((m) => (
            <li key={m.month} className="flex h-full flex-col items-center justify-end gap-1" title={`${formatDate(`${m.month}-01`, "MMMM yyyy")}: ${m.count}`}>
              <span className="text-[11px] tabular-nums text-muted-foreground">{m.count || ""}</span>
              <span className="w-full rounded-md bg-primary/80" style={{ height: `${(m.count / maxMonth) * 100}%`, minHeight: m.count ? 4 : 0 }} aria-hidden="true" />
              <span className="text-[10px] text-muted-foreground sm:text-[11px]">{formatDate(`${m.month}-01`, "MMM")}</span>
              <span className="sr-only">
                {formatDate(`${m.month}-01`, "MMMM yyyy")}: {m.count}
              </span>
            </li>
          ))}
        </ol>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="By grade">
          <Table rows={stats.byGrade.map((g) => ({ key: g.grade, name: g.grade, ...g }))} />
        </Card>
        <Card title="Top organizations">
          <Table rows={stats.topOrganizations.map((o) => ({ key: o.name, ...o }))} />
        </Card>
      </div>
    </div>
  );
}

function Figure({ label, value, hint, tone }: { label: string; value: number | string; hint?: string; tone?: string }) {
  return (
    <div className="bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("mt-1.5 text-2xl font-semibold tracking-tight tabular-nums", tone)}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Card({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border bg-card p-5 md:p-6">
      <h2 className="font-heading text-[1.05rem] font-semibold tracking-tight">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Bar({ label, value, share, tone }: { label: string; value: number; share: number; tone: string }) {
  return (
    <li className="grid gap-1">
      <div className="flex items-baseline justify-between text-sm">
        <span>{label}</span>
        <span className="tabular-nums">
          <span className="font-semibold">{value}</span>
          <span className="ml-1.5 text-xs text-muted-foreground">{share}%</span>
        </span>
      </div>
      <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <span className={cn("block h-full rounded-full", tone)} style={{ width: `${share}%` }} />
      </span>
    </li>
  );
}

function Table({ rows }: { rows: { key: string; name: string; total: number; passed: number; failed: number }[] }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs text-muted-foreground">
          <th className="pb-2 font-normal">Name</th>
          <th className="pb-2 text-right font-normal">Applied</th>
          <th className="pb-2 text-right font-normal">Passed</th>
          <th className="pb-2 text-right font-normal">Failed</th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {rows.map((r) => (
          <tr key={r.key}>
            <td className="max-w-0 truncate py-2 pr-2" title={r.name}>
              {r.name}
            </td>
            <td className="py-2 text-right tabular-nums">{r.total}</td>
            <td className="py-2 text-right text-status-done tabular-nums">{r.passed}</td>
            <td className="py-2 text-right text-destructive tabular-nums">{r.failed}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
