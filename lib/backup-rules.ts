/**
 * The backup file: which tables it holds, in the order they must be restored
 * (parents before children), and how to read one back safely.
 */
export const BACKUP_TABLES = [
  { table: "categories", label: "Study categories" },
  { table: "subcategories", label: "Subcategories" },
  { table: "tasks", label: "Study tasks" },
  { table: "time_sessions", label: "Study sessions" },
  { table: "habits", label: "Habits" },
  { table: "habit_logs", label: "Habit check-ins" },
  { table: "money_accounts", label: "Money accounts" },
  { table: "money_categories", label: "Money categories" },
  { table: "money_recurring", label: "Repeating entries" },
  { table: "money_entries", label: "Transactions" },
  { table: "money_budgets", label: "Budgets" },
  { table: "todos", label: "To-dos" },
  { table: "notes", label: "Notes" },
  { table: "job_applications", label: "Job applications" },
] as const;

export type BackupTable = (typeof BACKUP_TABLES)[number]["table"];
export type BackupRow = Record<string, unknown> & { id: string };

export const isBackupTable = (t: unknown): t is BackupTable => BACKUP_TABLES.some((b) => b.table === t);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

export type ParsedBackup = { exportedAt: string | null; tables: { table: BackupTable; label: string; rows: BackupRow[] }[]; invalidRows: number };

/**
 * Reads a backup file's JSON. Accepts every version this app has written (the first only had
 * Study and Habits). Rows without a proper id are dropped and counted, never guessed at.
 */
export function parseBackup(json: unknown): { ok: true; backup: ParsedBackup } | { ok: false; error: string } {
  if (!json || typeof json !== "object" || Array.isArray(json)) return { ok: false, error: "This isn't a DaybookLife backup file." };
  const data = json as Record<string, unknown>;
  if (data.app !== undefined && data.app !== "DaybookLife") return { ok: false, error: "This backup is from a different app." };
  const known = BACKUP_TABLES.filter((b) => Array.isArray(data[b.table]));
  if (known.length === 0) return { ok: false, error: "This isn't a DaybookLife backup file." };

  let invalidRows = 0;
  const tables = known.map((b) => {
    const rows: BackupRow[] = [];
    for (const r of data[b.table] as unknown[]) {
      if (r && typeof r === "object" && !Array.isArray(r) && isUuid((r as Record<string, unknown>).id)) rows.push(r as BackupRow);
      else invalidRows += 1;
    }
    return { table: b.table, label: b.label, rows: sortForRestore(b.table, rows) };
  });
  return { ok: true, backup: { exportedAt: typeof data.exported_at === "string" ? data.exported_at : null, tables, invalidRows } };
}

/**
 * Oldest first, so anything that points at an earlier row of the same table (a repeating
 * to-do's "next") arrives after it; jobs keep their order so new Job# codes follow the old ones.
 */
export function sortForRestore(table: BackupTable, rows: BackupRow[]): BackupRow[] {
  const key = (r: BackupRow) => {
    if (table === "job_applications" && typeof r.serial === "number") return String(r.serial).padStart(12, "0");
    const v = r.created_at ?? r.started_at ?? r.day;
    return typeof v === "string" ? v : "";
  };
  return [...rows].sort((a, b) => key(a).localeCompare(key(b)));
}

/** Splits rows into batches small enough to send in one request. */
export function chunkRows<T>(rows: T[], maxBytes = 400_000, maxRows = 500): T[][] {
  const chunks: T[][] = [];
  let current: T[] = [];
  let bytes = 0;
  for (const row of rows) {
    const size = JSON.stringify(row).length;
    if (current.length && (bytes + size > maxBytes || current.length >= maxRows)) {
      chunks.push(current);
      current = [];
      bytes = 0;
    }
    current.push(row);
    bytes += size;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

/**
 * What a restored row is allowed to carry: plain column names only. user_id is dropped so the
 * database stamps the signed-in user; a job's serial is dropped because new ones are numbered.
 */
export function cleanRow(table: BackupTable, row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (!/^[a-z][a-z0-9_]{0,62}$/.test(k) || k === "user_id") continue;
    if (table === "job_applications" && k === "serial") continue;
    out[k] = v;
  }
  return out;
}
