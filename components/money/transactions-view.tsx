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

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <MonthSwitcher month={data.month} thisMonth={today.slice(0, 7)} base="/money/transactions" />
        <Button onClick={() => setDialog({})} className="ml-auto h-11 gap-2 rounded-xl px-4 shadow-md shadow-primary/20" disabled={data.accounts.length === 0}>
          <PlusIcon /> Add entry
        </Button>
      </div>

      <section aria-label="Filters" className="grid gap-3 rounded-3xl border bg-card p-3 shadow-xs md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)] md:items-center">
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

      <p className="flex flex-wrap gap-x-4 px-1 text-sm text-muted-foreground tabular-nums">
        <span>{shown.length} {shown.length === 1 ? "entry" : "entries"}</span>
        <span>
          In <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatTaka(totalEarned)}</span>
        </span>
        <span>
          Out <span className="font-semibold text-foreground">{formatTaka(totalSpent)}</span>
        </span>
      </p>

      {days.length === 0 ? (
        <p className="rounded-3xl border border-dashed px-6 py-12 text-center text-sm text-muted-foreground">No entries match.</p>
      ) : (
        <div className="grid gap-4">
          {days.map((d) => (
            <section key={d.day} aria-label={d.day} className="rounded-3xl border bg-card p-2 shadow-xs md:p-3">
              <header className="flex items-baseline gap-2 px-2 pt-1 pb-2">
                <h2 className="font-heading text-sm font-semibold">{formatDayLabel(d.day, today)}</h2>
                <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                  {d.earned > 0 && <span className="text-emerald-600 dark:text-emerald-400">+{formatTaka(d.earned)} · </span>}
                  {formatTaka(d.spent)} spent
                </span>
              </header>
              <ul className="grid gap-0.5">
                {d.entries.map((e) => (
                  <EntryRow key={e.id} entry={e} accounts={accounts} categories={categories} onOpen={(entry) => setDialog({ entry })} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <EntryDialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)} entry={dialog?.entry} accounts={data.accounts} categories={data.categories} today={today} />
    </div>
  );
}
