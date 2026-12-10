import { addDays, formatDate } from "@/lib/dates";
import type { MoneyRepeat, Repeat } from "@/lib/database.types";

export const REPEATS: { value: Repeat; label: string; every: string }[] = [
  { value: "daily", label: "Daily", every: "Every day" },
  { value: "weekly", label: "Weekly", every: "Every week" },
  { value: "monthly", label: "Monthly", every: "Every month" },
  { value: "yearly", label: "Yearly", every: "Every year" },
];
export const MONEY_REPEATS = REPEATS.filter((r) => r.value !== "daily") as { value: MoneyRepeat; label: string; every: string }[];

export const isRepeat = (v: unknown): v is Repeat => REPEATS.some((r) => r.value === v);

const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate(); // month is 1-based
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The date after `day` for a repeat. Monthly and yearly keep to `anchor` (the day of the
 * month it started on), clamped to short months: the 31st becomes 30 Apr, then 31 May again.
 */
export function advance(day: string, every: Repeat, anchor = Number(day.slice(8, 10))): string {
  if (every === "daily") return addDays(day, 1);
  if (every === "weekly") return addDays(day, 7);
  let y = Number(day.slice(0, 4));
  let m = Number(day.slice(5, 7));
  if (every === "monthly") {
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  } else y += 1;
  return `${y}-${pad(m)}-${pad(Math.min(anchor, daysInMonth(y, m)))}`;
}

/**
 * When a repeating to-do is ticked off, the next one's due date: the first repeat after its
 * due date that's still ahead of today. A daily to-do done late is due tomorrow, not yesterday.
 */
export function nextDue(due: string | null, every: Repeat, today: string): string {
  const start = due ?? today;
  const anchor = Number(start.slice(8, 10));
  let next = advance(start, every, anchor);
  for (let i = 0; next <= today && i < 5000; i++) next = advance(next, every, anchor);
  return next;
}

/**
 * Every date a repeating money entry is owed up to today, oldest first, and where it goes
 * next. Capped, so a template left alone for years can't flood the ledger in one go.
 */
export function dueDates(nextDay: string, every: MoneyRepeat, anchor: number, today: string, max = 60): { days: string[]; next: string } {
  const days: string[] = [];
  let next = nextDay;
  while (next <= today && days.length < max) {
    days.push(next);
    next = advance(next, every, anchor);
  }
  return { days, next };
}

/** "Every month on the 5th", "Every week on Friday", "Every year on 12 March". */
export function repeatLabel(every: Repeat, day: string, anchor = Number(day.slice(8, 10))): string {
  if (every === "daily") return "Every day";
  if (every === "weekly") return `Every week on ${formatDate(day, "EEEE")}`;
  if (every === "monthly") return `Every month on the ${ordinal(anchor)}`;
  return `Every year on ${anchor} ${formatDate(day, "MMMM")}`;
}

export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
}
