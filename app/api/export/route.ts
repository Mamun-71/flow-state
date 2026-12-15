import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/data";
import { missingTable } from "@/lib/modules-data";
import { dayOf, todayStr } from "@/lib/dates";
import { sessionSeconds } from "@/lib/time";
import { BACKUP_TABLES, LAST_BACKUP_COOKIE, type BackupTable } from "@/lib/backup-rules";

type Row = Record<string, unknown> & { id: string };
type PageResult = PromiseLike<{ data: Row[] | null; error: { code?: string; message: string } | null }>;
/** Just enough of the query builder to page through any table by name. */
type LooseDb = { from(table: string): { select(columns: string): { order(column: string): { range(from: number, to: number): PageResult } } } };

/** Every table in the backup, in restore order. Row-level security limits each to the signed-in user. */
const TABLES = BACKUP_TABLES.map((b) => b.table);
type Table = BackupTable;

const CSV_TABLES = ["tasks", "sessions", "transactions", "todos", "notes", "jobs"] as const;
type CsvTable = (typeof CSV_TABLES)[number];

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  // Quote when needed, and neutralize spreadsheet formulas.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function toCsv(rows: Record<string, unknown>[], columns: string[]): string {
  return [columns.join(","), ...rows.map((r) => columns.map((c) => csvCell(r[c])).join(","))].join("\r\n");
}

const taka = (poisha: unknown) => (typeof poisha === "number" ? (poisha / 100).toFixed(2) : "");
const str = (v: unknown) => (typeof v === "string" ? v : "");

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const params = request.nextUrl.searchParams;
  const format = params.get("format") === "csv" ? "csv" : "json";
  const table: CsvTable = (CSV_TABLES as readonly string[]).includes(params.get("table") ?? "") ? (params.get("table") as CsvTable) : "tasks";

  const db = supabase as unknown as LooseDb;
  /** All rows of a table, past the 1,000-row page limit; null if the table hasn't been set up yet. */
  const all = async (name: Table): Promise<Row[] | null> => {
    try {
      return await readAll<Row>((a, b) => db.from(name).select("*").order("id").range(a, b));
    } catch (error) {
      if (missingTable(error as { code?: string })) return null;
      throw error;
    }
  };
  const needed: readonly Table[] =
    format === "json"
      ? TABLES
      : {
          tasks: ["categories", "subcategories", "tasks", "time_sessions"] as const,
          sessions: ["categories", "subcategories", "tasks", "time_sessions"] as const,
          transactions: ["money_accounts", "money_categories", "money_entries"] as const,
          todos: ["todos"] as const,
          notes: ["notes"] as const,
          jobs: ["job_applications"] as const,
        }[table];

  let data: Partial<Record<Table, Row[] | null>>;
  try {
    const rows = await Promise.all(needed.map(all));
    data = Object.fromEntries(needed.map((t, i) => [t, rows[i]]));
  } catch {
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
  const rowsOf = (t: Table) => data[t] ?? [];
  const stamp = todayStr();

  if (format === "json") {
    const counts = Object.fromEntries(TABLES.map((t) => [t, rowsOf(t).length]));
    const body = JSON.stringify({ app: "DaybookLife", version: 2, exported_at: new Date().toISOString(), counts, ...Object.fromEntries(TABLES.map((t) => [t, rowsOf(t)])) }, null, 2);
    const res = new NextResponse(body, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="daybooklife-backup-${stamp}.json"`,
        "Cache-Control": "no-store",
      },
    });
    // Remember the day of the last full backup on this device, for the reminder.
    res.cookies.set(LAST_BACKUP_COOKIE, stamp, { path: "/", maxAge: 400 * 86400, sameSite: "lax", httpOnly: true, secure: request.nextUrl.protocol === "https:" });
    return res;
  }

  const nameOf = (t: Table) => new Map(rowsOf(t).map((r) => [r.id, str(r.name)]));
  let csv: string;
  switch (table) {
    case "sessions":
    case "tasks": {
      const categoryName = nameOf("categories");
      const subName = nameOf("subcategories");
      const tasks = [...rowsOf("tasks")].sort((a, b) => str(a.planned_date).localeCompare(str(b.planned_date)) || Number(a.sort_order) - Number(b.sort_order));
      const sessions = [...rowsOf("time_sessions")].sort((a, b) => str(a.started_at).localeCompare(str(b.started_at)));
      if (table === "sessions") {
        const taskById = new Map(tasks.map((t) => [t.id, t]));
        const rows = sessions.map((s) => {
          const task = taskById.get(str(s.task_id));
          return {
            day: dayOf(str(s.started_at)),
            started_at: s.started_at,
            ended_at: s.ended_at,
            minutes: Math.round(sessionSeconds(str(s.started_at), (s.ended_at as string | null) ?? null) / 60),
            source: s.source,
            task: task?.title,
            category: task ? categoryName.get(str(task.category_id)) : "",
            subcategory: task?.subcategory_id ? subName.get(str(task.subcategory_id)) : "",
            task_id: s.task_id,
            session_id: s.id,
          };
        });
        csv = toCsv(rows, ["day", "started_at", "ended_at", "minutes", "source", "task", "category", "subcategory", "task_id", "session_id"]);
      } else {
        const actual = new Map<string, number>();
        for (const s of sessions) actual.set(str(s.task_id), (actual.get(str(s.task_id)) ?? 0) + sessionSeconds(str(s.started_at), (s.ended_at as string | null) ?? null));
        const rows = tasks.map((t) => ({
          planned_date: t.planned_date,
          title: t.title,
          category: categoryName.get(str(t.category_id)),
          subcategory: t.subcategory_id ? subName.get(str(t.subcategory_id)) : "",
          status: t.status,
          estimated_minutes: t.estimated_minutes,
          actual_minutes: Math.round((actual.get(t.id) ?? 0) / 60),
          completed_at: t.completed_at,
          description: t.description,
          id: t.id,
        }));
        csv = toCsv(rows, ["planned_date", "title", "category", "subcategory", "status", "estimated_minutes", "actual_minutes", "completed_at", "description", "id"]);
      }
      break;
    }
    case "transactions": {
      const account = nameOf("money_accounts");
      const category = nameOf("money_categories");
      const rows = [...rowsOf("money_entries")]
        .sort((a, b) => str(a.day).localeCompare(str(b.day)) || str(a.created_at).localeCompare(str(b.created_at)))
        .map((e) => ({
          day: e.day,
          kind: e.kind,
          amount_taka: taka(e.amount_poisha),
          fee_taka: e.fee_poisha ? taka(e.fee_poisha) : "",
          category: e.category_id ? category.get(str(e.category_id)) : "",
          account: account.get(str(e.account_id)),
          to_account: e.to_account_id ? account.get(str(e.to_account_id)) : "",
          note: e.note,
          id: e.id,
        }));
      csv = toCsv(rows, ["day", "kind", "amount_taka", "fee_taka", "category", "account", "to_account", "note", "id"]);
      break;
    }
    case "todos": {
      const rows = [...rowsOf("todos")].sort((a, b) => str(a.created_at).localeCompare(str(b.created_at)));
      csv = toCsv(rows, ["title", "priority", "due_date", "completed_at", "created_at", "notes", "id"]);
      break;
    }
    case "notes": {
      const rows = [...rowsOf("notes")].sort((a, b) => str(a.day).localeCompare(str(b.day)) || str(a.created_at).localeCompare(str(b.created_at)));
      csv = toCsv(rows, ["day", "title", "emotion", "mood", "pinned", "body", "id"]);
      break;
    }
    case "jobs": {
      const rows = [...rowsOf("job_applications")].sort((a, b) => Number(a.serial ?? 0) - Number(b.serial ?? 0));
      csv = toCsv(rows, ["serial", "title", "organization", "post_name", "post_no", "status", "result", "apply_date", "exam_date", "grade", "id"]);
      break;
    }
  }

  return new NextResponse("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="daybooklife-${table}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
