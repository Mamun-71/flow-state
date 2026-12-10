"use client";

import { startTransition, useState, useTransition } from "react";
import { ArchiveIcon, ArchiveRestoreIcon, CheckIcon, PencilIcon, PlusIcon, SparklesIcon, Trash2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { createMoneyCategory, deleteAccount, deleteMoneyCategory, saveAccount, seedMoneyDefaults, setAccountArchived, setBudget } from "@/actions/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CATEGORY_COLORS } from "@/lib/colors";
import { ACCOUNT_KINDS, formatTaka, parseTaka } from "@/lib/money-rules";
import type { MoneyData, AccountView } from "@/lib/money";
import type { MoneyAccountKind } from "@/lib/database.types";
import { safe } from "@/lib/safe";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

type Data = Extract<MoneyData, { ready: true }>;

/** Run a server action; toast the result. */
function run(action: () => Promise<ActionResult>, success?: string) {
  startTransition(async () => {
    const res = await safe(action());
    if (!res.ok) toast.error(res.error);
    else if (success) toast.success(success);
  });
}

export function MoneySetup({ data }: { data: Data }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Accounts accounts={data.accounts} />
      <div className="grid content-start gap-6">
        <Budgets data={data} />
        <Categories data={data} />
      </div>
    </div>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="rounded-3xl border bg-card p-5 md:p-6">
      <h2 className="font-heading text-lg font-semibold tracking-tight">{title}</h2>
      {sub && <p className="mt-0.5 text-sm text-muted-foreground">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

// ── Accounts ─────────────────────────────────────────────────

function Accounts({ accounts }: { accounts: AccountView[] }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const live = accounts.filter((a) => !a.archived_at);
  const archived = accounts.filter((a) => a.archived_at);
  return (
    <Section title="Accounts" sub="Where your money is: cash in hand, mobile wallets, bank, savings.">
      {accounts.length === 0 && (
        <Button className="mb-3 w-full gap-2" variant="outline" onClick={() => run(seedMoneyDefaults, "Accounts and categories are ready")}>
          <SparklesIcon /> Add Cash, bKash, Nagad, Bank and common categories
        </Button>
      )}
      <ul className="grid gap-2">
        {live.map((a) =>
          editing === a.id ? (
            <AccountForm key={a.id} account={a} onDone={() => setEditing(null)} />
          ) : (
            <li key={a.id} className="flex items-center gap-3 rounded-2xl border px-3 py-2.5">
              <span className="size-3 rounded-full" style={{ backgroundColor: a.color ?? "var(--primary)" }} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{a.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {ACCOUNT_KINDS.find((k) => k.value === a.kind)?.label}, started with {formatTaka(a.opening_poisha)}
                </span>
              </span>
              <span className={cn("text-sm font-semibold tabular-nums", a.balance < 0 && "text-destructive")}>{formatTaka(a.balance)}</span>
              <Button variant="ghost" size="icon-sm" onClick={() => setEditing(a.id)} aria-label={`Edit ${a.name}`}>
                <PencilIcon />
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => run(() => setAccountArchived(a.id, true), `Archived ${a.name}`)} aria-label={`Archive ${a.name}`}>
                <ArchiveIcon />
              </Button>
            </li>
          ),
        )}
        {editing === "new" ? (
          <AccountForm onDone={() => setEditing(null)} />
        ) : (
          <Button variant="outline" className="h-10 justify-start gap-2 rounded-2xl border-dashed" onClick={() => setEditing("new")}>
            <PlusIcon /> Add account
          </Button>
        )}
      </ul>
      {archived.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-muted-foreground">Archived ({archived.length})</summary>
          <ul className="mt-2 grid gap-1.5">
            {archived.map((a) => (
              <li key={a.id} className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm">
                <span className="flex-1 truncate">{a.name}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{formatTaka(a.balance)}</span>
                <Button variant="ghost" size="sm" onClick={() => run(() => setAccountArchived(a.id, false), `Restored ${a.name}`)}>
                  <ArchiveRestoreIcon /> Restore
                </Button>
                <Button variant="ghost" size="icon-sm" className="text-destructive" onClick={() => run(() => deleteAccount(a.id), `Deleted ${a.name}`)} aria-label={`Delete ${a.name}`}>
                  <Trash2Icon />
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Section>
  );
}

function AccountForm({ account, onDone }: { account?: AccountView; onDone: () => void }) {
  const [name, setName] = useState(account?.name ?? "");
  const [kind, setKind] = useState<MoneyAccountKind>(account?.kind ?? "cash");
  const [opening, setOpening] = useState(account ? String(account.opening_poisha / 100) : "");
  const [color, setColor] = useState(account?.color ?? CATEGORY_COLORS[0].hex);
  const [pending, start] = useTransition();
  return (
    <li className="grid gap-3 rounded-2xl border border-primary/30 bg-primary/[0.04] p-3">
      <div className="grid grid-cols-[minmax(0,1fr)_9rem] gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Account name" aria-label="Account name" maxLength={60} className="h-10" autoFocus />
        <NativeSelect aria-label="Kind" value={kind} onChange={(e) => setKind(e.target.value as MoneyAccountKind)}>
          {ACCOUNT_KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <label className="grid gap-1 text-xs text-muted-foreground">
        Balance when you start tracking (৳)
        <Input value={opening} onChange={(e) => setOpening(e.target.value.replace(/[^\d.,-]/g, ""))} inputMode="decimal" placeholder="0" className="h-10 text-sm text-foreground tabular-nums" />
      </label>
      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Colour">
        {CATEGORY_COLORS.map((c) => (
          <button key={c.hex} type="button" role="radio" aria-checked={color === c.hex} aria-label={c.name} onClick={() => setColor(c.hex)} className="flex size-8 items-center justify-center rounded-lg hover:bg-muted">
            <span className={cn("size-5 rounded-full", color === c.hex && "ring-2 ring-foreground/70 ring-offset-2 ring-offset-card")} style={{ backgroundColor: c.hex }} />
          </button>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button
          size="sm"
          disabled={pending || !name.trim()}
          onClick={() =>
            start(async () => {
              const raw = opening.trim().replace(/,/g, "");
              const openingPoisha = raw ? Math.round(Number(raw) * 100) : 0;
              if (!Number.isFinite(openingPoisha)) return void toast.error("Enter a valid opening balance");
              const res = await safe(saveAccount(account?.id ?? null, { name, kind, openingPoisha, color }));
              if (res.ok) {
                toast.success(account ? "Account saved" : `Added ${name.trim()}`);
                onDone();
              } else toast.error(res.error);
            })
          }
        >
          <CheckIcon /> {account ? "Save" : "Add"}
        </Button>
      </div>
    </li>
  );
}

// ── Budgets ──────────────────────────────────────────────────

function Budgets({ data }: { data: Data }) {
  const expense = data.categories.filter((c) => c.kind === "expense");
  const budgetOf = new Map(data.budgets.map((b) => [b.category_id, b.limit_poisha]));
  const spentOf = new Map(data.byCategory.map((c) => [c.id, c.poisha]));
  return (
    <Section title="Monthly budgets" sub="A limit per category. The overview warns you near 80% and when you go over.">
      {expense.length === 0 ? (
        <p className="text-sm text-muted-foreground">Add expense categories first.</p>
      ) : (
        <ul className="grid gap-2">
          {expense.map((c) => (
            <BudgetRow key={c.id} id={c.id} name={c.name} color={c.color} limit={budgetOf.get(c.id) ?? null} spent={spentOf.get(c.id) ?? 0} />
          ))}
        </ul>
      )}
    </Section>
  );
}

function BudgetRow({ id, name, color, limit, spent }: { id: string; name: string; color: string | null; limit: number | null; spent: number }) {
  const [value, setValue] = useState(limit ? String(limit / 100) : "");
  const changed = (parseTaka(value) ?? null) !== limit && !(value === "" && limit === null);
  return (
    <li className="flex items-center gap-2">
      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color ?? "var(--muted-foreground)" }} aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
      <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">{formatTaka(spent)} spent</span>
      <div className="relative w-28">
        <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted-foreground">৳</span>
        <Input
          aria-label={`Budget for ${name}`}
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/[^\d.,]/g, ""))}
          inputMode="decimal"
          placeholder="No limit"
          className="h-9 pl-6 text-sm tabular-nums"
        />
      </div>
      <Button
        size="icon-sm"
        variant={changed ? "default" : "ghost"}
        disabled={!changed}
        aria-label={`Save budget for ${name}`}
        onClick={() => {
          const p = value.trim() ? parseTaka(value) : null;
          if (value.trim() && !p) return void toast.error("Enter an amount, e.g. 5000");
          run(() => setBudget(id, p), p ? `Budget for ${name}: ${formatTaka(p)}` : `Removed the ${name} budget`);
        }}
      >
        <CheckIcon />
      </Button>
    </li>
  );
}

// ── Categories ───────────────────────────────────────────────

function Categories({ data }: { data: Data }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"expense" | "income">("expense");
  return (
    <Section title="Categories" sub="For grouping spending and income.">
      {(["expense", "income"] as const).map((k) => (
        <div key={k} className="mb-4">
          <p className="mb-2 text-xs font-medium text-muted-foreground capitalize">{k}</p>
          <ul className="flex flex-wrap gap-1.5">
            {data.categories
              .filter((c) => c.kind === k)
              .map((c) => (
                <li key={c.id} className="group inline-flex h-8 items-center gap-1.5 rounded-full border pr-1 pl-3 text-sm">
                  <span className="size-2 rounded-full" style={{ backgroundColor: c.color ?? "var(--muted-foreground)" }} aria-hidden="true" />
                  {c.name}
                  <button
                    type="button"
                    onClick={() => run(() => deleteMoneyCategory(c.id), `Deleted ${c.name}`)}
                    className="flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
                    aria-label={`Delete ${c.name}`}
                  >
                    <XIcon className="size-3.5" />
                  </button>
                </li>
              ))}
          </ul>
        </div>
      ))}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const color = CATEGORY_COLORS[data.categories.length % CATEGORY_COLORS.length].hex;
          run(() => createMoneyCategory({ name, kind, color }), `Added ${name.trim()}`);
          setName("");
        }}
      >
        <NativeSelect aria-label="Category type" value={kind} onChange={(e) => setKind(e.target.value as "expense" | "income")} className="w-32">
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </NativeSelect>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category" aria-label="New category name" maxLength={60} className="h-10" />
        <Button type="submit" className="h-10" disabled={!name.trim()}>
          <PlusIcon /> Add
        </Button>
      </form>
    </Section>
  );
}
