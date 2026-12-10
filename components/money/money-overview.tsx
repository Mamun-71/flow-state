"use client";

import Link from "next/link";
import { startTransition, useState } from "react";
import { ArrowRightIcon, PlusIcon, Repeat2Icon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { seedMoneyDefaults, stopRecurring } from "@/actions/money";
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
import { repeatLabel } from "@/lib/repeat-rules";
import { EntryDialog } from "@/components/money/entry-dialog";
import { EntryRow, MonthSwitcher } from "@/components/money/shared";
import { MoneyIcon } from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatTaka } from "@/lib/money-rules";
import { formatDate } from "@/lib/dates";
import type { AccountView, MoneyData } from "@/lib/money";
import type { MoneyCategory, MoneyEntry, MoneyRecurring } from "@/lib/database.types";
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
        <Button onClick={() => setDialog({})} className="ml-auto h-11 gap-2 rounded-xl px-4">
          <PlusIcon /> Add entry
        </Button>
      </div>

      {/* The month's ledger: what you have, then what came in, went out and stayed */}
      <section aria-label="Summary" className="grid overflow-hidden rounded-3xl border bg-card sm:grid-cols-3 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <div className="p-5 sm:col-span-3 md:p-6 lg:col-span-1">
          <p className="text-sm text-muted-foreground">Balance, all accounts</p>
          <p className={cn("mt-2 font-heading text-5xl leading-none font-semibold tracking-[-0.04em] tabular-nums", data.totalBalance < 0 && "text-destructive")}>
            {formatTaka(data.totalBalance)}
          </p>
          <ul className="mt-5 grid gap-1.5 text-sm">
            {liveAccounts.map((a) => (
              <li key={a.id} className="flex items-center gap-2">
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: a.color ?? "var(--primary)" }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{a.name}</span>
                <span className={cn("font-medium tabular-nums", a.balance < 0 && "text-destructive")}>{formatTaka(a.balance)}</span>
              </li>
            ))}
          </ul>
        </div>
        <Figure label="Income" value={formatTaka(data.income)} tone="good" hint={incomeHint(data.entries.filter((e) => e.kind === "income").length)} />
        <Figure
          label="Spent"
          value={formatTaka(spent)}
          hint={change === null ? "Expenses and transfer fees" : `${Math.abs(Math.round(change * 100))}% ${change > 0 ? "more" : "less"} than last month`}
        />
        <Figure
          label="Saved"
          value={formatTaka(data.net)}
          tone={data.net >= 0 ? undefined : "bad"}
          hint={savingsRate !== null ? `${Math.round(savingsRate * 100)}% of what came in` : "Nothing came in yet"}
        />
      </section>

      <Card title="This month, day by day" sub="Tap a day to see its entries">
        <MoneyCalendar
          daily={data.daily}
          month={data.month}
          today={today}
          entries={data.entries}
          accounts={accounts}
          categories={categories}
          onOpen={(entry) => setDialog({ entry })}
        />
      </Card>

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

      {data.recurring && data.recurring.length > 0 && <Repeating items={data.recurring} accounts={accounts} categories={categories} today={today} />}

      <EntryDialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)} entry={dialog?.entry} accounts={data.accounts} categories={data.categories} today={today} recurring={data.recurring} />
    </div>
  );
}

function Figure({ label, value, tone, hint }: { label: string; value: string; tone?: "good" | "bad"; hint?: string }) {
  return (
    <div className="flex min-w-0 flex-col border-t p-5 sm:[&:not(:nth-child(2))]:border-l md:p-6 lg:border-t-0 lg:border-l">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-2 text-2xl font-semibold tracking-tight tabular-nums",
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
    <section aria-label={title} className="rounded-3xl border bg-card p-4 md:p-5">
      <div className="mb-4 flex items-baseline gap-2">
        <h2 className="font-heading font-semibold">{title}</h2>
        {sub && <span className="text-xs text-muted-foreground tabular-nums">{sub}</span>}
        {action && <span className="ml-auto">{action}</span>}
      </div>
      {children}
    </section>
  );
}

const WEEKDAYS = ["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"];
const FIRST_WEEKDAY = 5; // Friday, like the study calendar

/**
 * The month as a calendar: each day shows money in (green) and money out. Tap a day to
 * list its entries underneath.
 */
function MoneyCalendar({
  daily,
  month,
  today,
  entries,
  accounts,
  categories,
  onOpen,
}: {
  daily: { day: string; poisha: number; income: number }[];
  month: string;
  today: string;
  entries: MoneyEntry[];
  accounts: Map<string, AccountView>;
  categories: Map<string, MoneyCategory>;
  onOpen: (entry: MoneyEntry) => void;
}) {
  const [selected, setSelected] = useState<string | null>(today.startsWith(month) ? today : null);
  const first = `${month}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() - FIRST_WEEKDAY + 7) % 7;
  const trail = (7 - ((lead + daily.length) % 7)) % 7;
  const dayEntries = selected ? entries.filter((e) => e.day === selected) : [];
  const sel = daily.find((d) => d.day === selected);

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {WEEKDAYS.map((w) => (
          <div key={w} className="pb-1 text-center text-[11px] font-medium text-muted-foreground" aria-hidden="true">
            <span className="sm:hidden">{w.charAt(0)}</span>
            <span className="hidden sm:inline">{w}</span>
          </div>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <div key={`lead-${i}`} aria-hidden="true" />
        ))}
        {daily.map((d) => {
          const isToday = d.day === today;
          const future = d.day > today;
          const active = d.income > 0 || d.poisha > 0;
          const isSel = d.day === selected;
          const label = `${formatDate(d.day, "EEEE d MMMM")}: ${d.income ? `${formatTaka(d.income)} in` : "nothing in"}, ${d.poisha ? `${formatTaka(d.poisha)} out` : "nothing out"}`;
          return (
            <button
              key={d.day}
              type="button"
              disabled={future}
              onClick={() => setSelected(isSel ? null : d.day)}
              aria-pressed={isSel}
              aria-label={label}
              title={label}
              className={cn(
                "flex min-h-14 flex-col items-stretch rounded-xl border border-border/60 p-1 text-left outline-none transition-colors sm:min-h-20 sm:p-2",
                "hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default disabled:opacity-40 disabled:hover:border-border/60",
                active ? "bg-primary/[0.06]" : "bg-card",
                isSel && "border-primary ring-2 ring-primary/25",
              )}
            >
              <span
                className={cn(
                  "flex size-5 items-center justify-center self-start rounded-full text-[11px] font-semibold tabular-nums sm:size-6 sm:text-xs",
                  isToday && "bg-primary text-primary-foreground",
                )}
              >
                {Number(d.day.slice(8))}
              </span>
              <span className="mt-auto grid gap-0.5 text-[10px] leading-tight font-semibold tabular-nums sm:text-xs">
                {d.income > 0 && (
                  <span className="truncate text-emerald-600 dark:text-emerald-400">
                    +<span className="sm:hidden">{formatTaka(d.income, { compact: true }).slice(1)}</span>
                    <span className="hidden sm:inline">{formatTaka(d.income)}</span>
                  </span>
                )}
                {d.poisha > 0 && (
                  <span className="truncate text-rose-600 dark:text-rose-400">
                    −<span className="sm:hidden">{formatTaka(d.poisha, { compact: true }).slice(1)}</span>
                    <span className="hidden sm:inline">{formatTaka(d.poisha)}</span>
                  </span>
                )}
              </span>
            </button>
          );
        })}
        {Array.from({ length: trail }, (_, i) => (
          <div key={`trail-${i}`} aria-hidden="true" />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" /> Income
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-rose-500" aria-hidden="true" /> Spent (expenses and fees)
        </span>
      </div>

      {selected && (
        <section aria-label={`Entries on ${formatDate(selected, "d MMMM")}`} className="rounded-2xl border bg-background/50 p-2 md:p-3">
          <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-2 pt-1 pb-2">
            <h3 className="text-sm font-semibold">{formatDate(selected, "EEEE, d MMMM")}</h3>
            <span className="ml-auto text-xs tabular-nums">
              {sel?.income ? <span className="text-emerald-600 dark:text-emerald-400">+{formatTaka(sel.income)}</span> : null}
              {sel?.income && sel?.poisha ? <span className="mx-1.5" aria-hidden="true" /> : null}
              {sel?.poisha ? <span className="text-rose-600 dark:text-rose-400">−{formatTaka(sel.poisha)}</span> : null}
            </span>
          </header>
          {dayEntries.length === 0 ? (
            <p className="px-2 pb-2 text-sm text-muted-foreground">Nothing recorded on this day.</p>
          ) : (
            <ul className="grid gap-0.5">
              {dayEntries.map((e) => (
                <EntryRow key={e.id} entry={e} accounts={accounts} categories={categories} onOpen={onOpen} />
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function Welcome() {
  return (
    <div className="rounded-3xl border bg-card p-8 text-center md:p-10">
      <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <MoneyIcon className="size-8" />
      </span>
      <h2 className="font-heading text-2xl font-semibold tracking-tight">Track every taka in seconds</h2>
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

function incomeHint(n: number) {
  return n === 0 ? "Nothing came in yet" : `${n} ${n === 1 ? "entry" : "entries"} this month`;
}

/** Rent, bills, salary: what comes round again, when it's next, and a way to stop it. */
function Repeating({
  items,
  accounts,
  categories,
  today,
}: {
  items: MoneyRecurring[];
  accounts: Map<string, AccountView>;
  categories: Map<string, MoneyCategory>;
  today: string;
}) {
  const [stopping, setStopping] = useState<MoneyRecurring | null>(null);
  const name = (r: MoneyRecurring) =>
    r.note || (r.category_id ? categories.get(r.category_id)?.name : null) || (r.kind === "transfer" ? `Transfer to ${accounts.get(r.to_account_id ?? "")?.name ?? "account"}` : r.kind === "income" ? "Income" : "Expense");
  return (
    <Card title="Repeating" sub={`${items.length} set up`}>
      <ul className="-mx-1 divide-y">
        {items.map((r) => {
          const cat = r.category_id ? categories.get(r.category_id) : undefined;
          return (
            <li key={r.id} className="flex items-center gap-3 px-1 py-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground" style={cat?.color ? { color: cat.color } : undefined}>
                <Repeat2Icon className="size-4.5" />
              </span>
              <span className="grid min-w-0 flex-1">
                <span className="truncate text-sm font-medium">{name(r)}</span>
                <span className="text-xs text-muted-foreground">
                  {repeatLabel(r.every, r.next_day, r.anchor_day)}, next {r.next_day === today ? "today" : formatDate(r.next_day, "d MMM")}
                </span>
              </span>
              <span className={cn("text-sm font-medium tabular-nums", r.kind === "income" && "text-emerald-600 dark:text-emerald-400")}>
                {r.kind === "income" ? "+" : ""}
                {formatTaka(r.amount_poisha)}
              </span>
              <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setStopping(r)} aria-label={`Stop repeating “${name(r)}”`}>
                Stop
              </Button>
            </li>
          );
        })}
      </ul>
      <AlertDialog open={stopping !== null} onOpenChange={(open) => !open && setStopping(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Stop repeating “{stopping ? name(stopping) : ""}”?</AlertDialogTitle>
            <AlertDialogDescription>Nothing more will be added from now on. The entries it already added stay in your ledger.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                const r = stopping;
                setStopping(null);
                if (!r) return;
                startTransition(async () => {
                  const res = await safe(stopRecurring(r.id));
                  if (res.ok) toast.success("Stopped");
                  else toast.error(res.error);
                });
              }}
            >
              Stop it
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
