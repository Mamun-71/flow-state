import "server-only";
import { createClient } from "@/lib/supabase/server";
import { missingTable } from "@/lib/modules-data";
import { formatDate } from "@/lib/dates";
import { formatTaka } from "@/lib/money-rules";
import { JOB_STATUS_LABEL } from "@/lib/job-meta";
import { likePattern, snippet, type Snippet } from "@/lib/search-rules";
import type { JobStatus } from "@/lib/database.types";

export type SearchModule = "tasks" | "notes" | "todos" | "money" | "jobs" | "habits";
export type SearchHit = { id: string; title: string; href: string; meta: string; snippet: Snippet | null; color: string | null; sortKey: string };
export type SearchGroup = { module: SearchModule; label: string; hits: SearchHit[]; total: number; capped: boolean; moreHref: string | null };

/** How many matches to fetch per field, and to show per module. */
const FETCH = 25;
const SHOW = 8;

type Result<T> = { data: T[] | null; error: { code?: string; message: string } | null };

/** Runs one query per searchable column and merges the rows; null if the module isn't set up. */
async function anyColumn<T extends { id: string }>(columns: string[], query: (column: string) => PromiseLike<Result<T>>): Promise<T[] | null> {
  const results = await Promise.all(columns.map(query));
  const rows = new Map<string, T>();
  for (const r of results) {
    if (missingTable(r.error)) return null;
    if (r.error) throw r.error;
    for (const row of r.data ?? []) rows.set(row.id, row);
  }
  return [...rows.values()];
}

function group(module: SearchModule, label: string, hits: SearchHit[] | null, moreHref: string | null = null): SearchGroup | null {
  if (!hits || hits.length === 0) return null;
  const sorted = hits.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  return { module, label, hits: sorted.slice(0, SHOW), total: sorted.length, capped: sorted.length >= FETCH, moreHref: sorted.length > SHOW ? moreHref : null };
}

/** Everything matching `q` across Study tasks, Notes, To-Do, Money, Jobs and Habits. */
export async function search(q: string): Promise<SearchGroup[]> {
  const supabase = await createClient();
  const p = likePattern(q);

  const [tasks, notes, todos, money, jobs, habits] = await Promise.all([
    anyColumn(["title", "description"], (c) =>
      supabase.from("tasks").select("id, title, description, planned_date, status, category:categories(name, color)").ilike(c, p).order("planned_date", { ascending: false }).limit(FETCH),
    ).then((rows) =>
      rows?.map((t) => {
        const cat = (Array.isArray(t.category) ? t.category[0] : t.category) as { name: string; color: string | null } | null;
        return {
          id: t.id,
          title: t.title,
          href: `/?date=${t.planned_date}`,
          meta: [formatDate(t.planned_date, "d MMM yyyy"), cat?.name, t.status === "done" ? "Done" : null].filter(Boolean).join(", "),
          snippet: t.title.toLowerCase().includes(q.toLowerCase()) ? null : snippet(t.description, q),
          color: cat?.color ?? null,
          sortKey: t.planned_date,
        };
      }) ?? null,
    ),

    anyColumn(["title", "body"], (c) => supabase.from("notes").select("id, day, title, body").ilike(c, p).order("day", { ascending: false }).limit(FETCH)).then(
      (rows) =>
        rows?.map((n) => ({
          id: n.id,
          title: n.title?.trim() || formatDate(n.day, "EEEE d MMMM"),
          href: `/notes?note=${n.id}`,
          meta: formatDate(n.day, "d MMM yyyy"),
          snippet: snippet(n.body, q),
          color: null,
          sortKey: n.day,
        })) ?? null,
    ),

    anyColumn(["title", "notes"], (c) => supabase.from("todos").select("id, title, notes, due_date, completed_at, created_at").ilike(c, p).order("created_at", { ascending: false }).limit(FETCH)).then(
      (rows) =>
        rows?.map((t) => ({
          id: t.id,
          title: t.title,
          href: t.completed_at ? "/todo?view=done" : "/todo?view=all",
          meta: t.completed_at ? `Done ${formatDate(t.completed_at.slice(0, 10), "d MMM")}` : t.due_date ? `Due ${formatDate(t.due_date, "d MMM yyyy")}` : "No due date",
          snippet: t.title.toLowerCase().includes(q.toLowerCase()) ? null : snippet(t.notes, q),
          color: null,
          sortKey: t.created_at,
        })) ?? null,
    ),

    (async () => {
      const rows = await anyColumn(["note"], (c) =>
        supabase.from("money_entries").select("id, kind, amount_poisha, note, day, category_id, created_at").ilike(c, p).order("day", { ascending: false }).limit(FETCH),
      );
      if (!rows) return null;
      const ids = [...new Set(rows.map((r) => r.category_id).filter((x): x is string => Boolean(x)))];
      const cats = ids.length ? await supabase.from("money_categories").select("id, name, color").in("id", ids) : { data: [] as { id: string; name: string; color: string | null }[] };
      const catBy = new Map((cats.data ?? []).map((c) => [c.id, c]));
      const KIND: Record<string, string> = { expense: "Spent", income: "Earned", transfer: "Transfer" };
      return rows.map((e) => {
        const cat = e.category_id ? catBy.get(e.category_id) : undefined;
        return {
          id: e.id,
          title: e.note ?? "",
          href: `/money/transactions?month=${e.day.slice(0, 7)}`,
          meta: [formatDate(e.day, "d MMM yyyy"), `${KIND[e.kind] ?? e.kind} ${formatTaka(e.amount_poisha)}`, cat?.name].filter(Boolean).join(", "),
          snippet: null,
          color: cat?.color ?? null,
          sortKey: `${e.day}${e.created_at}`,
        };
      });
    })(),

    anyColumn(["title", "organization", "post_name"], (c) =>
      supabase.from("job_applications").select("id, title, organization, post_name, status, apply_date, created_at").ilike(c, p).order("created_at", { ascending: false }).limit(FETCH),
    ).then(
      (rows) =>
        rows?.map((j) => ({
          id: j.id,
          title: j.post_name || j.title,
          href: `/jobs?q=${encodeURIComponent(q)}`,
          meta: [j.organization, JOB_STATUS_LABEL[j.status as JobStatus], j.apply_date ? `Applied ${formatDate(j.apply_date, "d MMM yyyy")}` : null].filter(Boolean).join(", "),
          snippet: null,
          color: null,
          sortKey: j.apply_date ?? j.created_at,
        })) ?? null,
    ),

    anyColumn(["name"], (c) => supabase.from("habits").select("id, name, color, archived_at, created_at").ilike(c, p).limit(FETCH)).then(
      (rows) =>
        rows?.map((h) => ({
          id: h.id,
          title: h.name,
          href: "/habits",
          meta: h.archived_at ? "Archived habit" : "Habit",
          snippet: null,
          color: h.color,
          sortKey: h.created_at,
        })) ?? null,
    ),
  ]);

  return [
    group("tasks", "Study tasks", tasks),
    group("notes", "Notes", notes),
    group("todos", "To-Do", todos),
    group("money", "Transactions", money),
    group("jobs", "Jobs", jobs, `/jobs?q=${encodeURIComponent(q)}`),
    group("habits", "Habits", habits),
  ].filter((g): g is SearchGroup => g !== null);
}
