import type { MoneyAccountKind } from "@/lib/database.types";

/** ৳ with Bangladeshi grouping (1,25,000). Whole taka unless there are poisha. */
export function formatTaka(poisha: number, opts: { sign?: boolean; compact?: boolean } = {}): string {
  const taka = poisha / 100;
  const abs = Math.abs(taka);
  let body: string;
  if (opts.compact && abs >= 100000) body = `${(abs / 100000).toFixed(abs >= 1000000 ? 0 : 1)}L`;
  else if (opts.compact && abs >= 1000) body = `${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  else body = abs.toLocaleString("en-IN", Number.isInteger(abs) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sign = taka < 0 ? "−" : opts.sign && taka > 0 ? "+" : "";
  return `${sign}৳${body}`;
}

/** "1,250.50" or "1250" → poisha; null if it isn't a positive amount. */
export function parseTaka(input: string): number | null {
  const clean = input.replace(/[৳,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const poisha = Math.round(Number(clean) * 100);
  return poisha > 0 ? poisha : null;
}

export const ACCOUNT_KINDS: { value: MoneyAccountKind; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "mfs", label: "Mobile wallet" },
  { value: "bank", label: "Bank" },
  { value: "card", label: "Card" },
  { value: "savings", label: "Savings" },
];

export const DEFAULT_ACCOUNTS: { name: string; kind: MoneyAccountKind; color: string }[] = [
  { name: "Cash", kind: "cash", color: "#1baf7a" },
  { name: "bKash", kind: "mfs", color: "#e87ba4" },
  { name: "Nagad", kind: "mfs", color: "#eb6834" },
  { name: "Bank", kind: "bank", color: "#2a78d6" },
];

export const DEFAULT_CATEGORIES: { name: string; kind: "income" | "expense"; color: string }[] = [
  { name: "Food", kind: "expense", color: "#eb6834" },
  { name: "Transport", kind: "expense", color: "#2a78d6" },
  { name: "Rent", kind: "expense", color: "#4a3aa7" },
  { name: "Bills", kind: "expense", color: "#eda100" },
  { name: "Mobile recharge", kind: "expense", color: "#e87ba4" },
  { name: "Education", kind: "expense", color: "#1baf7a" },
  { name: "Shopping", kind: "expense", color: "#e34948" },
  { name: "Health", kind: "expense", color: "#008300" },
  { name: "Family", kind: "expense", color: "#8a5cd8" },
  { name: "Charity", kind: "expense", color: "#2a9d8f" },
  { name: "Other", kind: "expense", color: "#7c8190" },
  { name: "Salary", kind: "income", color: "#1baf7a" },
  { name: "Tuition", kind: "income", color: "#2a78d6" },
  { name: "Freelance", kind: "income", color: "#4a3aa7" },
  { name: "Gift", kind: "income", color: "#e87ba4" },
  { name: "Other income", kind: "income", color: "#7c8190" },
];

export function monthBounds(month: string): { first: string; next: string } {
  const [y, m] = month.split("-").map(Number);
  return { first: `${month}-01`, next: new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10) };
}

export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export function isMonthStr(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
}
