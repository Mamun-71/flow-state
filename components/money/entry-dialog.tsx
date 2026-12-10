"use client";

import { useState, useTransition } from "react";
import { ArrowDownLeftIcon, ArrowRightLeftIcon, ArrowUpRightIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { deleteEntry, saveEntry } from "@/actions/money";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { FieldError } from "@/components/task-fields";
import { parseTaka } from "@/lib/money-rules";
import type { AccountView } from "@/lib/money";
import type { MoneyCategory, MoneyEntry, MoneyEntryKind } from "@/lib/database.types";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";

const KINDS: { value: MoneyEntryKind; label: string; icon: typeof ArrowUpRightIcon; tone: string }[] = [
  { value: "expense", label: "Expense", icon: ArrowUpRightIcon, tone: "data-[on=true]:bg-rose-500/12 data-[on=true]:text-rose-600 dark:data-[on=true]:text-rose-400" },
  { value: "income", label: "Income", icon: ArrowDownLeftIcon, tone: "data-[on=true]:bg-emerald-500/12 data-[on=true]:text-emerald-700 dark:data-[on=true]:text-emerald-400" },
  { value: "transfer", label: "Transfer", icon: ArrowRightLeftIcon, tone: "data-[on=true]:bg-sky-500/12 data-[on=true]:text-sky-700 dark:data-[on=true]:text-sky-400" },
];

export function EntryDialog({
  open,
  onOpenChange,
  entry,
  accounts,
  categories,
  today,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entry?: MoneyEntry;
  accounts: AccountView[];
  categories: MoneyCategory[];
  today: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-1.5rem)] gap-0 overflow-y-auto p-0 sm:max-w-lg">
        {open && <EntryForm key={entry?.id ?? "new"} entry={entry} accounts={accounts} categories={categories} today={today} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function EntryForm({
  entry,
  accounts,
  categories,
  today,
  onDone,
}: {
  entry?: MoneyEntry;
  accounts: AccountView[];
  categories: MoneyCategory[];
  today: string;
  onDone: () => void;
}) {
  const active = accounts.filter((a) => !a.archived_at || a.id === entry?.account_id || a.id === entry?.to_account_id);
  const [kind, setKind] = useState<MoneyEntryKind>(entry?.kind ?? "expense");
  const [amount, setAmount] = useState(entry ? String(entry.amount_poisha / 100) : "");
  const [fee, setFee] = useState(entry?.fee_poisha ? String(entry.fee_poisha / 100) : "");
  const [accountId, setAccountId] = useState(entry?.account_id ?? active[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState(entry?.to_account_id ?? active.find((a) => a.id !== accountId)?.id ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(entry?.category_id ?? null);
  const [day, setDay] = useState(entry?.day ?? today);
  const [note, setNote] = useState(entry?.note ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const cats = categories.filter((c) => c.kind === (kind === "income" ? "income" : "expense"));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountPoisha = parseTaka(amount);
    if (!amountPoisha) {
      setErrors({ amountPoisha: "Enter an amount, e.g. 250" });
      return;
    }
    const feePoisha = fee.trim() ? parseTaka(fee) : 0;
    if (fee.trim() && !feePoisha) {
      setErrors({ feePoisha: "Enter a fee, or leave it empty" });
      return;
    }
    start(async () => {
      const res = await safe(
        saveEntry(entry?.id ?? null, {
          kind,
          amountPoisha,
          feePoisha: feePoisha ?? 0,
          accountId,
          toAccountId: kind === "transfer" ? toAccountId : null,
          categoryId: kind === "transfer" ? null : categoryId,
          day,
          note,
        }),
      );
      if (res.ok) {
        toast.success(entry ? "Entry saved" : `${KINDS.find((k) => k.value === kind)!.label} added`);
        onDone();
      } else {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
      }
    });
  };

  if (active.length === 0) {
    return (
      <div className="p-6">
        <DialogTitle className="text-lg">Add an account first</DialogTitle>
        <DialogDescription className="mt-1">Money is recorded against an account, like Cash or bKash. Set them up in Accounts &amp; budgets.</DialogDescription>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="border-b bg-gradient-to-b from-primary/[0.07] to-transparent px-5 pt-5 pb-4 pr-12">
        <DialogTitle className="text-lg font-semibold">{entry ? "Edit entry" : "Add money entry"}</DialogTitle>
        <DialogDescription>Amounts in taka.</DialogDescription>
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-2xl bg-muted p-1" role="radiogroup" aria-label="Type">
          {KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              role="radio"
              aria-checked={kind === k.value}
              data-on={kind === k.value}
              onClick={() => {
                setKind(k.value);
                setCategoryId(null);
              }}
              className={cn(
                "flex h-10 items-center justify-center gap-1.5 rounded-xl text-sm text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-[on=true]:bg-background data-[on=true]:font-semibold data-[on=true]:shadow-xs",
                k.tone,
              )}
            >
              <k.icon className="size-4" /> {k.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 p-5">
        <div className="grid gap-1.5">
          <Label htmlFor="entry-amount">Amount</Label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-2xl font-semibold text-muted-foreground">৳</span>
            <input
              id="entry-amount"
              inputMode="decimal"
              autoFocus={!entry}
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
              placeholder="0"
              aria-invalid={Boolean(errors.amountPoisha)}
              className="h-16 w-full rounded-2xl border border-input bg-background pr-4 pl-11 text-3xl font-bold tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 aria-invalid:border-destructive dark:bg-input/30"
            />
          </div>
          <FieldError message={errors.amountPoisha} />
        </div>

        <div className={cn("grid gap-3", kind === "transfer" ? "grid-cols-2" : "grid-cols-1")}>
          <div className="grid gap-1.5">
            <Label htmlFor="entry-account">{kind === "transfer" ? "From" : kind === "income" ? "Into" : "Paid from"}</Label>
            <NativeSelect id="entry-account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {active.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          {kind === "transfer" && (
            <div className="grid gap-1.5">
              <Label htmlFor="entry-to">To</Label>
              <NativeSelect id="entry-to" value={toAccountId} onChange={(e) => setToAccountId(e.target.value)} aria-invalid={Boolean(errors.toAccountId)}>
                {active.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </NativeSelect>
              <FieldError message={errors.toAccountId} />
            </div>
          )}
        </div>

        {kind === "transfer" ? (
          <div className="grid gap-1.5">
            <Label htmlFor="entry-fee">Fee (optional)</Label>
            <Input id="entry-fee" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="e.g. 18.50 for a cash-out" className="h-10" />
            <FieldError message={errors.feePoisha} />
            <p className="text-xs text-muted-foreground">A fee counts as spending; the amount itself just moves between accounts.</p>
          </div>
        ) : (
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Category</legend>
            {cats.length === 0 ? (
              <p className="text-sm text-muted-foreground">No {kind} categories yet. Add some in Accounts &amp; budgets.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {cats.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={categoryId === c.id}
                    onClick={() => setCategoryId(categoryId === c.id ? null : c.id)}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      categoryId === c.id ? "border-primary/50 bg-primary/10 font-medium" : "text-muted-foreground hover:bg-muted/60",
                    )}
                  >
                    <span className="size-2 rounded-full" style={{ backgroundColor: c.color ?? "var(--muted-foreground)" }} aria-hidden="true" />
                    {c.name}
                  </button>
                ))}
              </div>
            )}
          </fieldset>
        )}

        <div className="grid gap-3 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
          <div className="grid gap-1.5">
            <Label htmlFor="entry-day">Date</Label>
            <DatePicker id="entry-day" value={day} max={today} onChange={(d) => d && setDay(d)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="entry-note">Note</Label>
            <Input id="entry-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Optional" className="h-10" />
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 flex items-center gap-2 border-t bg-popover/95 px-5 py-3.5 backdrop-blur">
        {entry && (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() =>
              start(async () => {
                const res = await safe(deleteEntry(entry.id));
                if (res.ok) {
                  toast.success("Entry deleted");
                  onDone();
                } else toast.error(res.error);
              })
            }
          >
            <Trash2Icon /> Delete
          </Button>
        )}
        <Button type="button" variant="outline" className="ml-auto h-10" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 px-5" disabled={pending}>
          {pending ? "Saving…" : entry ? "Save" : "Add"}
        </Button>
      </div>
    </form>
  );
}
