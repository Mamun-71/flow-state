"use client";

import Link from "next/link";
import { startTransition, useState } from "react";
import { ArrowRightIcon, PlusIcon, SparklesIcon, TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { toast } from "sonner";
import { seedMoneyDefaults } from "@/actions/money";
import { EntryDialog } from "@/components/money/entry-dialog";
import { EntryRow, MonthSwitcher } from "@/components/money/shared";
import { MoneyIcon } from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatTaka } from "@/lib/money-rules";
import { formatDate } from "@/lib/dates";
import type { MoneyData } from "@/lib/money";
import type { MoneyEntry } from "@/lib/database.types";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";

type Data = Extract<MoneyData, { ready: true }>;

export function MoneyOverview({ data, today }: { data: Data; today: string }) {
  const [dialog, setDialog] = useState<{ entry?: MoneyEntry } | null>(null);
  const thisMonth = today.slice(0, 7);
  const accounts = new Map(data.accounts.map((a) => [a.id, a]));
  const categories = new Map(data.categories.map((c) => [c.id, c]));
  const liveAccounts = data.accounts.filter((a) => !a.archived_at);

  if (data.accounts.length === 0) return <Welcome />;

  const spent = data.expense + data.fees;
  const savingsRate = data.income > 0 ? data.net / data.income : null;
  const change = data.lastMonthExpense > 0 ? spent / data.lastMonthExpense - 1 : null;
  const isCurrent = data.month === thisMonth;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <MonthSwitcher month={data.month} thisMonth={thisMonth} base="/money" />
        <Button onClick={() => setDialog({})} className="ml-auto h-11 gap-2 rounded-xl px-4 shadow-md shadow-primary/20">
          <PlusIcon /> Add entry
        </Button>
      </div>

      {/* Headline: what you have, and this month's flow */}
      <section aria-label="Summary" className="grid gap-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)]">
        <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/[0.14] via-card to-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Total balance</p>
          <p className={cn("mt-1 text-4xl font-bold tracking-tight tabular-nums", data.totalBalance < 0 && "text-destructive")}>{formatTaka(data.totalBalance)}</p>
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {liveAccounts.map((a) => (
              <li key={a.id} className="inline-flex items-center gap-1.5 rounded-full border bg-background/70 px-2.5 py-1 text-xs">
                <span className="size-2 rounded-full" style={{ backgroundColor: a.color ?? "var(--primary)" }} aria-hidden="true" />
                <span className="text-muted-foreground">{a.name}</span>
                <span className={cn("font-semibold tabular-nums", a.balance < 0 && "text-destructive")}>{formatTaka(a.balance, { compact: true })}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Figure label="Income" value={formatTaka(data.income)} tone="good" />
          <Figure
            label="Spent"
            value={formatTaka(spent)}
            hint={
              change === null ? undefined : (
                <span className={cn("inline-flex items-center gap-0.5", change > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")}>
                  {change > 0 ? <TrendingUpIcon className="size-3.5" /> : <TrendingDownIcon className="size-3.5" />}
                  {Math.abs(Math.round(change * 100))}% vs last month
                </span>
              )
            }
          />
          <Figure
            label="Saved"
            value={formatTaka(data.net)}
            tone={data.net >= 0 ? "good" : "bad"}
            hint={savingsRate !== null ? `${Math.round(savingsRate * 100)}% of income` : undefined}
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card title="Daily spending" sub={isCurrent ? `Today ${formatTaka(data.spentToday)}` : formatDate(`${data.month}-01`, "MMMM")}>
          <DailyBars daily={data.daily} today={today} />
        </Card>

        <Card title="Where it went" sub={spent ? `${formatTaka(spent)} this month` : undefined}>
          {data.byCategory.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No spending recorded this month.</p>
          ) : (
            <ul className="grid gap-3">
              {data.byCategory.slice(0, 8).map((c) => {
                const ratio = c.budget ? c.poisha / c.budget : null;
                return (
                  <li key={c.id ?? "none"} className="grid gap-1">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color ?? "var(--muted-foreground)" }} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      <span className="font-semibold tabular-nums">{formatTaka(c.poisha)}</span>
                      <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">{c.poisha ? `${Math.round(c.share * 100)}%` : ""}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div
                        className={cn("h-full rounded-full transition-[width] duration-700", ratio !== null && ratio > 1 && "!bg-destructive", ratio !== null && ratio > 0.8 && ratio <= 1 && "!bg-amber-500")}
                        style={{ width: `${Math.min(100, (ratio ?? c.share) * 100)}%`, backgroundColor: c.color ?? "var(--primary)" }}
                      />
                    </div>
                    {c.budget !== null && (
                      <p className={cn("text-xs tabular-nums", ratio! > 1 ? "text-destructive" : ratio! > 0.8 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")}>
                        {ratio! > 1 ? `${formatTaka(c.poisha - c.budget)} over the ${formatTaka(c.budget)} budget` : `${formatTaka(c.budget - c.poisha)} left of ${formatTaka(c.budget)}`}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/money/setup" className="mt-4 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            Set budgets <ArrowRightIcon className="size-3.5" />
          </Link>
        </Card>
      </div>

      <Card
        title="Recent"
        action={
          <Link href={`/money/transactions${isCurrent ? "" : `?month=${data.month}`}`} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            All transactions <ArrowRightIcon className="size-3.5" />
          </Link>
        }
      >
        {data.entries.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nothing recorded this month yet. Add your first expense or income.</p>
        ) : (
          <ul className="-mx-2 grid gap-0.5">
            {data.entries.slice(0, 8).map((e) => (
              <EntryRow key={e.id} entry={e} accounts={accounts} categories={categories} onOpen={(entry) => setDialog({ entry })} showDate />
            ))}
          </ul>
        )}
      </Card>

      <EntryDialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)} entry={dialog?.entry} accounts={data.accounts} categories={data.categories} today={today} />
    </div>
  );
}

function Figure({ label, value, tone, hint }: { label: string; value: string; tone?: "good" | "bad"; hint?: React.ReactNode }) {
  return (
    <div className="flex flex-col justify-between rounded-3xl border bg-card p-4 shadow-xs">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-2 text-xl font-bold tracking-tight tabular-nums sm:text-2xl",
          tone === "good" && "text-emerald-600 dark:text-emerald-400",
          tone === "bad" && "text-destructive",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Card({ title, sub, action, children }: { title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="rounded-3xl border bg-card p-4 shadow-xs md:p-5">
      <div className="mb-4 flex items-baseline gap-2">
        <h2 className="font-semibold">{title}</h2>
        {sub && <span className="text-xs text-muted-foreground tabular-nums">{sub}</span>}
        {action && <span className="ml-auto">{action}</span>}
      </div>
      {children}
    </section>
  );
}

/** One bar per day; today outlined; the dashed line is the month's daily average. */
function DailyBars({ daily, today }: { daily: { day: string; poisha: number }[]; today: string }) {
  const max = Math.max(...daily.map((d) => d.poisha), 1);
  const spentDays = daily.filter((d) => d.day <= today);
  const avg = spentDays.length ? spentDays.reduce((s, d) => s + d.poisha, 0) / spentDays.length : 0;
  return (
    <figure>
      <div className="relative flex h-40 items-end gap-[3px]">
        {avg > 0 && (
          <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted-foreground/50" style={{ bottom: `${(avg / max) * 100}%` }}>
            <span className="absolute -top-5 right-0 rounded bg-card px-1 text-[10px] text-muted-foreground tabular-nums">avg {formatTaka(Math.round(avg / 100) * 100, { compact: true })}</span>
          </div>
        )}
        {daily.map((d) => (
          <div key={d.day} className="group relative flex h-full flex-1 items-end" title={`${formatDate(d.day, "EEE d MMM")}: ${formatTaka(d.poisha)}`}>
            <div
              className={cn(
                "bar-grow w-full rounded-t-[4px] transition-colors",
                d.poisha ? "bg-primary/70 group-hover:bg-primary" : "bg-muted",
                d.day === today && "bg-primary ring-2 ring-primary/30",
                d.day > today && "bg-muted/50",
              )}
              style={{ height: d.poisha ? `${Math.max(4, (d.poisha / max) * 100)}%` : "3px" }}
            />
          </div>
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between text-[11px] text-muted-foreground tabular-nums">
        <span>1</span>
        <span>{Math.ceil(daily.length / 2)}</span>
        <span>{daily.length}</span>
      </figcaption>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show as table</summary>
        <ul className="mt-2 grid max-h-48 grid-cols-2 gap-x-4 overflow-auto tabular-nums sm:grid-cols-3">
          {daily
            .filter((d) => d.poisha)
            .map((d) => (
              <li key={d.day} className="flex justify-between border-b py-1">
                <span>{formatDate(d.day, "EEE d")}</span>
                <span>{formatTaka(d.poisha)}</span>
              </li>
            ))}
        </ul>
      </details>
    </figure>
  );
}

function Welcome() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/[0.12] via-card to-card p-8 text-center shadow-sm">
      <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30">
        <MoneyIcon className="size-8" />
      </span>
      <h2 className="text-xl font-semibold">Track every taka in seconds</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        Start with Cash, bKash, Nagad and Bank accounts plus common categories like Food, Transport and Bills. You can rename or add
        more any time.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button
          className="h-11 gap-2 rounded-xl px-5"
          onClick={() =>
            startTransition(async () => {
              const res = await safe(seedMoneyDefaults());
              if (res.ok) toast.success("Accounts and categories are ready");
              else toast.error(res.error);
            })
          }
        >
          <SparklesIcon /> Set up in one click
        </Button>
        <Link href="/money/setup" className={cn(buttonVariants({ variant: "outline" }), "h-11 rounded-xl px-5")}>
          Set up myself
        </Link>
      </div>
    </div>
  );
}
