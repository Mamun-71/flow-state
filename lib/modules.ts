/** The app's modules, in sidebar order. Study is the default (it lives at "/"). */
export type ModuleId = "study" | "money" | "habits" | "todo" | "notes";

export type SubLink = { href: string; label: string };
export type ModuleDef = { id: ModuleId; label: string; href: string; tagline: string; children?: SubLink[] };

export const MODULES: ModuleDef[] = [
  {
    id: "study",
    label: "Study",
    href: "/",
    tagline: "Focus time, tasks and exams",
    children: [
      { href: "/", label: "Today" },
      { href: "/calendar", label: "Calendar" },
      { href: "/tasks", label: "Tasks" },
      { href: "/jobs", label: "Jobs" },
      { href: "/stats", label: "Stats" },
      { href: "/categories", label: "Categories" },
    ],
  },
  {
    id: "money",
    label: "Money",
    href: "/money",
    tagline: "Income, spending and savings",
    children: [
      { href: "/money", label: "Overview" },
      { href: "/money/transactions", label: "Transactions" },
      { href: "/money/setup", label: "Accounts & budgets" },
    ],
  },
  { id: "habits", label: "Habits", href: "/habits", tagline: "Daily habits and streaks" },
  { id: "todo", label: "To-Do", href: "/todo", tagline: "Everyday tasks by priority" },
  { id: "notes", label: "Notes", href: "/notes", tagline: "Daily notes and reflections" },
];

const STUDY_PATHS = ["/calendar", "/tasks", "/jobs", "/stats", "/categories"];

/** Which module a path belongs to (Settings and admin pages belong to none). */
export function moduleOf(pathname: string): ModuleId | null {
  if (pathname === "/" || STUDY_PATHS.some((p) => pathname.startsWith(p))) return "study";
  for (const m of MODULES) if (m.id !== "study" && pathname.startsWith(m.href)) return m.id;
  return null;
}

/** Exact match for "/" and section roots; prefix match for everything else. */
export function isLinkActive(pathname: string, href: string, siblings: string[] = []): boolean {
  if (href === "/") return pathname === "/";
  if (pathname === href) return true;
  // A section root (e.g. /money) is active only if no more specific sibling matches.
  if (!pathname.startsWith(`${href}/`)) return false;
  return !siblings.some((s) => s !== href && s.length > href.length && pathname.startsWith(s));
}
