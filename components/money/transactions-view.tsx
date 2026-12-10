"use client";

import { useState } from "react";
import { PlusIcon, SearchIcon } from "lucide-react";
import { EntryDialog } from "@/components/money/entry-dialog";
import { EntryRow, MonthSwitcher } from "@/components/money/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { formatTaka } from "@/lib/money-rules";
import { formatDayLabel } from "@/lib/dates";
import type { MoneyData } from "@/lib/money";
import type { MoneyEntry, MoneyEntryKind } from "@/lib/database.types";
import { cn } from "@/lib/utils";

type Data = Extract<MoneyData, { ready: true }>;
type Kind = "all" | MoneyEntryKind;

export function TransactionsView({ data, today }: { data: Data; today: string }) {
  const [dialog, setDialog] = useState<{ entry?: MoneyEntry } | null>(null);
  const [kind, setKind] = useState<Kind>("all");
  const [account, setAccount] = useState("");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const accounts = new Map(data.accounts.map((a) => [a.id, a]));
  const categories = new Map(data.categories.map((c) => [c.id, c]));

  const q = query.trim().toLowerCase();
  const shown = data.entries.filter(
    (e) =>
      (kind === "all" || e.kind === kind) &&
      (!account || e.account_id === account || e.to_account_id === account) &&
      (!category || e.category_id === category) &&
      (!q || `${e.note ?? ""} ${e.category_id ? (categories.get(e.category_id)?.name ?? "") : ""}`.toLowerCase().includes(q)),
  );

  const days: { day: string; entries: MoneyEntry[]; spent: number; earned: number }[] = [];
  for (const e of shown) {
    let g = days.at(-1);
    if (!g || g.day !== e.day) {
      g = { day: e.day, entries: [], spent: 0, earned: 0 };
      days.push(g);
    }
    g.entries.push(e);
    if (e.kind === "expense") g.spent += e.amount_poisha;
    else if (e.kind === "transfer") g.spent += e.fee_poisha;
    else g.earned += e.amount_poisha;
  }
  const totalSpent = days.reduce((s, d) => s + d.spent, 0);
  const totalEarned = days.reduce((s, d) => s + d.earned, 0);
  const net = totalEarned - totalSpent;
  const filtered = kind !== "all" || Boolean(account) || Boolean(category) || Boolean(q);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <MonthSwitcher month={data.month} thisMonth={today.slice(0, 7)} base="/money/transactions" />
        <Button onClick={() => setDialog({})} className="ml-auto h-11 gap-2 rounded-xl px-4" disabled={data.accounts.length === 0}>
          <PlusIcon /> Add entry
        </Button>
      </div>

      {/* The month in one band: what went out, what came in */}
      <section aria-label="Totals" className="grid grid-cols-3 overflow-hidden rounded-3xl border bg-card lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <div className="col-span-3 p-5 md:p-6 lg:col-span-1">
          <p className="text-sm text-muted-foreground">{filtered ? "Spent, in these entries" : "Spent this month"}</p>
          <p className="mt-2 font-heading text-5xl leading-none font-semibold tracking-[-0.04em] tabular-nums">{formatTaka(totalSpent)}</p>
          <p className="mt-3 text-xs text-muted-foreground tabular-nums">
            Across {days.length} {days.length === 1 ? "day" : "days"} with entries
          </p>
        </div>
        <Total label="Earned" value={formatTaka(totalEarned)} className="text-emerald-600 dark:text-emerald-400" />
        <Total label="Net" value={`${net < 0 ? "−" : "+"}${formatTaka(Math.abs(net))}`} className={net < 0 ? "text-destructive" : undefined} border />
        <Total label="Entries" value={String(shown.length)} border />
      </section>

      <section aria-label="Filters" className="grid gap-3 rounded-2xl border bg-card p-2 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)] md:items-center">
        <div className="flex gap-1 rounded-xl bg-muted p-1" role="radiogroup" aria-label="Type">
          {(["all", "expense", "income", "transfer"] as Kind[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={cn(
                "h-8 flex-1 rounded-lg px-3 text-sm text-muted-foreground capitalize outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                kind === k && "bg-background font-medium text-foreground shadow-xs",
              )}
            >
              {k}
            </button>
          ))}
        </div>
        <NativeSelect aria-label="Account" value={account} onChange={(e) => setAccount(e.target.value)}>
          <option value="">All accounts</option>
          {data.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {data.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.kind})
            </option>
          ))}
        </NativeSelect>
        <label className="relative">
          <span className="sr-only">Search notes</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes" className="h-10 rounded-xl pl-9" />
        </label>
      </section>

      {days.length === 0 ? (
        <p className="rounded-3xl border border-dashed px-6 py-12 text-center text-sm text-muted-foreground">No entries match.</p>
      ) : (
        <div className="grid gap-4">
          {days.map((d) => (
            <section key={d.day} aria-label={d.day} className="overflow-hidden rounded-2xl border bg-card">
              <header className="flex items-baseline gap-2 border-b bg-muted/30 px-4 py-2.5">
                <h2 className="font-heading text-sm font-semibold">{formatDayLabel(d.day, today)}</h2>
                <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                  {d.earned > 0 && <span className="mr-3 text-emerald-600 dark:text-emerald-400">+{formatTaka(d.earned)} in</span>}
                  {formatTaka(d.spent)} spent
                </span>
              </header>
              <ul className="grid gap-0.5 p-1.5 md:p-2">
                {d.entries.map((e) => (
                  <EntryRow key={e.id} entry={e} accounts={accounts} categories={categories} onOpen={(entry) => setDialog({ entry })} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <EntryDialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)} entry={dialog?.entry} accounts={data.accounts} categories={data.categories} today={today} recurring={data.recurring} />
    </div>
  );
}

function Total({ label, value, className, border }: { label: string; value: string; className?: string; border?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col border-t p-3 sm:p-5 md:p-6 lg:border-t-0 lg:border-l", border && "border-l")}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("mt-2 text-lg font-semibold tracking-tight whitespace-nowrap tabular-nums sm:text-2xl", className)}>{value}</p>
    </div>
  );
}
