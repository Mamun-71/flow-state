import "server-only";
import { createClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/data";
import { missingTable } from "@/lib/modules-data";
import { addDays, diffDays } from "@/lib/dates";
import { monthBounds, shiftMonth, summarizeMoney, type MoneySummary } from "@/lib/money-rules";
import type { MoneyAccount, MoneyBudget, MoneyCategory, MoneyEntry, MoneyRecurring } from "@/lib/database.types";
import { dueDates } from "@/lib/repeat-rules";

export type AccountView = MoneyAccount & { balance: number };
export type CategoryTotal = { id: string | null; name: string; color: string | null; poisha: number; share: number; budget: number | null };

export type MoneyData =
  | { ready: false }
  | {
      ready: true;
      month: string;
      accounts: AccountView[];
      categories: MoneyCategory[];
      budgets: MoneyBudget[];
      /** Entries in the month, newest first. */
      entries: MoneyEntry[];
      totalBalance: number;
      income: number;
      expense: number;
      fees: number;
      net: number;
      lastMonthExpense: number;
      /** Per day of the month: spending (expenses + transfer fees) and income. */
      daily: { day: string; poisha: number; income: number }[];
      byCategory: CategoryTotal[];
      incomeByCategory: CategoryTotal[];
      spentToday: number;
      /** Repeating entries, soonest first; null until 009_repeats.sql has been run. */
      recurring: MoneyRecurring[] | null;
    };

type Slim = Pick<MoneyEntry, "kind" | "amount_poisha" | "fee_poisha" | "account_id" | "to_account_id" | "day">;

export async function getMoney(month: string, today: string): Promise<MoneyData> {
  const supabase = await createClient();
  // The setup check, and adding any repeating entries that have come due, at once
  // (both before reading the ledger).
  const [probe, recurring] = await Promise.all([
    supabase.from("money_accounts").select("id").limit(1),
    catchUpRecurring(supabase, today),
  ]);
  if (missingTable(probe.error)) return { ready: false };
  if (probe.error) throw probe.error;

  const { first, next } = monthBounds(month);
  const prev = monthBounds(shiftMonth(month, -1));
  const [accountsRes, categoriesRes, budgetsRes, monthEntries, allSlim] = await Promise.all([
    supabase.from("money_accounts").select("*").order("sort_order").order("created_at"),
    supabase.from("money_categories").select("*").order("name"),
    supabase.from("money_budgets").select("*"),
    readAll<MoneyEntry>((a, b) =>
      supabase.from("money_entries").select("*").gte("day", first).lt("day", next).order("day", { ascending: false }).order("created_at", { ascending: false }).range(a, b),
    ),
    readAll<Slim>((a, b) =>
      supabase.from("money_entries").select("kind, amount_poisha, fee_poisha, account_id, to_account_id, day").order("id").range(a, b),
    ),
  ]);
  for (const r of [accountsRes, categoriesRes, budgetsRes]) if (r.error) throw r.error;
  const accounts = accountsRes.data!;
  const categories = categoriesRes.data!;
  const budgets = budgetsRes.data!;

  // Balances: opening + income − expense − transfers out − fees + transfers in.
  const delta = new Map<string, number>();
  const add = (id: string, v: number) => delta.set(id, (delta.get(id) ?? 0) + v);
  let lastMonthExpense = 0;
  for (const e of allSlim) {
    if (e.kind === "income") add(e.account_id, e.amount_poisha);
    else if (e.kind === "expense") add(e.account_id, -e.amount_poisha);
    else {
      add(e.account_id, -e.amount_poisha - e.fee_poisha);
      if (e.to_account_id) add(e.to_account_id, e.amount_poisha);
    }
    if (e.day >= prev.first && e.day < prev.next) {
      if (e.kind === "expense") lastMonthExpense += e.amount_poisha;
      else if (e.kind === "transfer") lastMonthExpense += e.fee_poisha;
    }
  }
  const accountViews: AccountView[] = accounts.map((a) => ({ ...a, balance: a.opening_poisha + (delta.get(a.id) ?? 0) }));

  let income = 0;
  let expense = 0;
  let fees = 0;
  let spentToday = 0;
  const perDay = new Map<string, number>();
  const incomePerDay = new Map<string, number>();
  const perCat = new Map<string | null, number>();
  const perIncomeCat = new Map<string | null, number>();
  for (const e of monthEntries) {
    if (e.kind === "income") {
      income += e.amount_poisha;
      incomePerDay.set(e.day, (incomePerDay.get(e.day) ?? 0) + e.amount_poisha);
      perIncomeCat.set(e.category_id, (perIncomeCat.get(e.category_id) ?? 0) + e.amount_poisha);
      continue;
    }
    const spent = e.kind === "expense" ? e.amount_poisha : e.fee_poisha;
    if (!spent) continue;
    if (e.kind === "expense") {
      expense += spent;
      perCat.set(e.category_id, (perCat.get(e.category_id) ?? 0) + spent);
    } else fees += spent;
    perDay.set(e.day, (perDay.get(e.day) ?? 0) + spent);
    if (e.day === today) spentToday += spent;
  }

  const days = Math.max(1, diffDays(next, first));
  const daily = Array.from({ length: days }, (_, i) => {
    const day = addDays(first, i);
    return { day, poisha: perDay.get(day) ?? 0, income: incomePerDay.get(day) ?? 0 };
  });

  const catMeta = new Map(categories.map((c) => [c.id, c]));
  const budgetOf = new Map(budgets.map((b) => [b.category_id, b.limit_poisha]));
  const toTotals = (m: Map<string | null, number>, total: number): CategoryTotal[] =>
    [...m.entries()]
      .map(([id, poisha]) => ({
        id,
        name: id ? (catMeta.get(id)?.name ?? "Unknown") : "Uncategorised",
        color: id ? (catMeta.get(id)?.color ?? null) : null,
        poisha,
        share: total ? poisha / total : 0,
        budget: id ? (budgetOf.get(id) ?? null) : null,
      }))
      .sort((a, b) => b.poisha - a.poisha);

  // Budgeted categories with nothing spent yet still show their budget.
  const byCategory = toTotals(perCat, expense);
  for (const b of budgets) {
    if (!byCategory.some((c) => c.id === b.category_id)) {
      const c = catMeta.get(b.category_id);
      if (c) byCategory.push({ id: c.id, name: c.name, color: c.color, poisha: 0, share: 0, budget: b.limit_poisha });
    }
  }

  return {
    ready: true,
    month,
    accounts: accountViews,
    categories,
    budgets,
    entries: monthEntries,
    totalBalance: accountViews.filter((a) => !a.archived_at).reduce((s, a) => s + a.balance, 0),
    income,
    expense,
    fees,
    net: income - expense - fees,
    lastMonthExpense,
    daily,
    byCategory,
    incomeByCategory: toTotals(perIncomeCat, income),
    spentToday,
    recurring,
  };
}

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * Adds an entry for every date a repeating entry has come due (up to today) and moves it on.
 * Safe to run from several tabs at once: the database refuses a second entry from the same
 * template on the same day, and next_day only moves forward from the value we read.
 * Returns every template afterwards, or null if 009_repeats.sql hasn't been run.
 */
export async function catchUpRecurring(supabase: Client, today: string): Promise<MoneyRecurring[] | null> {
  const res = await supabase.from("money_recurring").select("*").order("next_day").order("created_at");
  if (missingTable(res.error)) return null;
  if (res.error) throw res.error;
  const templates = res.data;

  for (const t of templates) {
    if (t.next_day > today) continue;
    const { days, next } = dueDates(t.next_day, t.every, t.anchor_day, today);
    if (days.length) {
      const { error } = await supabase.from("money_entries").upsert(
        days.map((day) => ({
          kind: t.kind,
          amount_poisha: t.amount_poisha,
          fee_poisha: t.fee_poisha,
          account_id: t.account_id,
          to_account_id: t.to_account_id,
          category_id: t.category_id,
          note: t.note,
          day,
          recurring_id: t.id,
        })),
        { onConflict: "recurring_id,day", ignoreDuplicates: true },
      );
      if (error) {
        // One broken template (say, an archived account) mustn't stop the Money page loading.
        console.error("Repeating entry", t.id, error);
        continue;
      }
    }
    const moved = await supabase.from("money_recurring").update({ next_day: next }).eq("id", t.id).eq("next_day", t.next_day);
    if (moved.error) console.error("Repeating entry", t.id, moved.error);
    t.next_day = next;
  }
  return templates.sort((a, b) => a.next_day.localeCompare(b.next_day));
}

export type MonthMoney = { month: string; summary: MoneySummary; previousSpending: number };

/** A month's money in short, with the month before's spending to compare. Null if Money isn't set up or the month is empty. */
export async function getMonthMoney(month: string): Promise<MonthMoney | null> {
  const supabase = await createClient();
  const prev = monthBounds(shiftMonth(month, -1));
  const { next } = monthBounds(month);
  type Row = Pick<MoneyEntry, "kind" | "amount_poisha" | "fee_poisha" | "category_id" | "day">;
  const [entries, categoriesRes] = await Promise.all([
    readAll<Row>((a, b) =>
      supabase.from("money_entries").select("kind, amount_poisha, fee_poisha, category_id, day").gte("day", prev.first).lt("day", next).order("id").range(a, b),
    ).catch(() => null), // Money not set up (or unreadable): show nothing
    supabase.from("money_categories").select("id, name, color"),
  ]);
  if (!entries || categoriesRes.error) return null;
  const inMonth = entries.filter((e) => e.day >= `${month}-01`);
  if (inMonth.length === 0) return null;
  const before = entries.filter((e) => e.day < `${month}-01`);
  return {
    month,
    summary: summarizeMoney(inMonth, categoriesRes.data),
    previousSpending: summarizeMoney(before, categoriesRes.data).spending,
  };
}
