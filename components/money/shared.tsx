import Link from "next/link";
import { ArrowDownLeftIcon, ArrowRightLeftIcon, ArrowUpRightIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { formatTaka, shiftMonth } from "@/lib/money-rules";
import { formatDate } from "@/lib/dates";
import type { MoneyCategory, MoneyEntry } from "@/lib/database.types";
import type { AccountView } from "@/lib/money";
import { cn } from "@/lib/utils";

export function MonthSwitcher({ month, thisMonth, base }: { month: string; thisMonth: string; base: string }) {
  const href = (m: string) => (m === thisMonth ? base : `${base}?month=${m}`);
  return (
    <nav aria-label="Month" className="flex items-center gap-1.5">
      <Link href={href(shiftMonth(month, -1))} className={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-10 rounded-xl")} aria-label="Previous month">
        <ChevronLeftIcon />
      </Link>
      <span className="min-w-32 text-center text-sm font-semibold">{formatDate(`${month}-01`, "MMMM yyyy")}</span>
      <Link
        href={href(shiftMonth(month, 1))}
        className={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-10 rounded-xl", month >= thisMonth && "pointer-events-none opacity-40")}
        aria-label="Next month"
        aria-disabled={month >= thisMonth}
      >
        <ChevronRightIcon />
      </Link>
    </nav>
  );
}

const KIND_META = {
  income: { icon: ArrowDownLeftIcon, tile: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400", amount: "text-emerald-600 dark:text-emerald-400" },
  expense: { icon: ArrowUpRightIcon, tile: "bg-rose-500/10 text-rose-600 dark:text-rose-400", amount: "text-foreground" },
  transfer: { icon: ArrowRightLeftIcon, tile: "bg-sky-500/12 text-sky-600 dark:text-sky-400", amount: "text-muted-foreground" },
} as const;

export function EntryRow({
  entry,
  accounts,
  categories,
  onOpen,
  showDate,
}: {
  entry: MoneyEntry;
  accounts: Map<string, AccountView>;
  categories: Map<string, MoneyCategory>;
  onOpen: (e: MoneyEntry) => void;
  showDate?: boolean;
}) {
  const meta = KIND_META[entry.kind];
  const cat = entry.category_id ? categories.get(entry.category_id) : null;
  const from = accounts.get(entry.account_id)?.name ?? "Account";
  const to = entry.to_account_id ? (accounts.get(entry.to_account_id)?.name ?? "Account") : null;
  const title = entry.kind === "transfer" ? `${from} → ${to}` : (entry.note || cat?.name || (entry.kind === "income" ? "Income" : "Expense"));
  const sub = [
    entry.kind === "transfer" ? (entry.note ?? "Transfer") : entry.note ? cat?.name : null,
    entry.kind !== "transfer" ? from : null,
    showDate ? formatDate(entry.day, "d MMM") : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(entry)}
        className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className={cn("relative flex size-10 shrink-0 items-center justify-center rounded-xl", meta.tile)}>
          <meta.icon className="size-4.5" />
          {cat?.color && <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-card" style={{ backgroundColor: cat.color }} aria-hidden="true" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{title}</span>
          {sub && <span className="block truncate text-xs text-muted-foreground">{sub}</span>}
        </span>
        <span className="text-right">
          <span className={cn("block text-sm font-semibold tabular-nums", meta.amount)}>
            {entry.kind === "income" ? "+" : entry.kind === "expense" ? "−" : ""}
            {formatTaka(entry.amount_poisha)}
          </span>
          {entry.fee_poisha > 0 && <span className="block text-xs text-muted-foreground tabular-nums">fee {formatTaka(entry.fee_poisha)}</span>}
        </span>
      </button>
    </li>
  );
}
