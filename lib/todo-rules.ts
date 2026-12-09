import { addDays, diffDays, formatDate } from "@/lib/dates";

export const PRIORITIES = [
  { value: 0, label: "None", short: "", color: "text-muted-foreground", ring: "border-muted-foreground/40", dot: "bg-muted-foreground/40" },
  { value: 1, label: "Low", short: "Low", color: "text-sky-500", ring: "border-sky-500", dot: "bg-sky-500" },
  { value: 2, label: "Medium", short: "Med", color: "text-amber-500", ring: "border-amber-500", dot: "bg-amber-500" },
  { value: 3, label: "High", short: "High", color: "text-rose-500", ring: "border-rose-500", dot: "bg-rose-500" },
] as const;

const WEEKDAY_WORDS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const WEEKDAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** "Today", "Tomorrow", "Overdue 2d", "Fri", "12 Jan" (human-formatted, like Todoist). */
export function dueLabel(due: string, today: string): { text: string; tone: "overdue" | "today" | "soon" | "later" } {
  const d = diffDays(due, today);
  if (d < 0) return { text: d === -1 ? "Yesterday" : `Overdue ${-d}d`, tone: "overdue" };
  if (d === 0) return { text: "Today", tone: "today" };
  if (d === 1) return { text: "Tomorrow", tone: "soon" };
  if (d < 7) return { text: formatDate(due, "EEEE"), tone: "soon" };
  return { text: formatDate(due, due.slice(0, 4) === today.slice(0, 4) ? "d MMM" : "d MMM yyyy"), tone: "later" };
}

/**
 * Pull a due date and priority off the END of quick-add text, so words in the
 * middle stay in the title ("Fix the monday bug" keeps "monday"):
 * "today", "tomorrow"/"tmr", a weekday ("fri", "friday"), "next week";
 * "!high" / "!med" / "!low" or "!3" / "!2" / "!1".
 */
export function parseQuickAdd(text: string, today: string): { title: string; due: string | null; priority: number } {
  let due: string | null = null;
  let priority = 0;
  const words = text.trim().split(/\s+/).filter(Boolean);
  while (words.length > 1) {
    const lw = words[words.length - 1].toLowerCase();
    const pr = lw.match(/^!(high|h|3|medium|med|m|2|low|l|1)$/);
    if (pr && priority === 0) {
      priority = /^(high|h|3)$/.test(pr[1]) ? 3 : /^(medium|med|m|2)$/.test(pr[1]) ? 2 : 1;
      words.pop();
      continue;
    }
    if (due === null) {
      if (lw === "today") due = today;
      else if (lw === "tomorrow" || lw === "tmr") due = addDays(today, 1);
      else if (lw === "week" && words[words.length - 2]?.toLowerCase() === "next" && words.length > 2) {
        due = addDays(today, 7);
        words.pop();
      } else {
        const wd = WEEKDAY_WORDS.findIndex((short, n) => lw === short || lw === WEEKDAY_NAMES[n]);
        if (wd >= 0) {
          const todayDow = new Date(`${today}T00:00:00Z`).getUTCDay();
          due = addDays(today, (wd - todayDow + 7) % 7 || 7);
        }
      }
      if (due !== null) {
        words.pop();
        continue;
      }
    }
    break;
  }
  return { title: words.join(" "), due, priority };
}
