"use server";

import { requireUser } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/action-result";
import { missingTable } from "@/lib/modules-data";
import { cleanRow, isBackupTable, isUuid } from "@/lib/backup-rules";

type DbError = { code?: string; message: string };
type Result = PromiseLike<{ data: { id: string }[] | null; error: DbError | null }>;
/** Just enough of the query builder to work on any backup table by name. */
type LooseDb = {
  from(table: string): {
    select(columns: string): { in(column: string, values: string[]): Result };
    upsert(rows: Record<string, unknown>[], options: { onConflict: string; ignoreDuplicates: boolean }): { select(columns: string): Result };
  };
};

const MAX_IDS = 200;
const MAX_ROWS = 500;

/** Which of these ids are already in your data (so the restore can skip them). */
export async function existingIds(table: string, ids: string[]): Promise<ActionResult<{ ids: string[] }>> {
  if (!isBackupTable(table)) return fail("Unknown table");
  if (!Array.isArray(ids) || ids.length > MAX_IDS || !ids.every(isUuid)) return fail("Invalid ids");
  const { supabase } = await requireUser();
  const { data, error } = await (supabase as unknown as LooseDb).from(table).select("id").in("id", ids);
  if (missingTable(error)) return { ok: true, data: { ids: [] } };
  if (error) return fail("Couldn't check what's already here.");
  return { ok: true, data: { ids: (data ?? []).map((r) => r.id) } };
}

export type RestoreBatchResult = { added: number; skipped: number; reason: string | null };

/**
 * Adds rows from a backup. Only ever inserts: a row whose id is already here is left exactly as
 * it is. Every row is stamped with the signed-in user, and row-level security still applies.
 * Columns this database doesn't have (an older setup) are dropped rather than failing the batch.
 */
export async function restoreRows(table: string, rows: unknown[]): Promise<ActionResult<RestoreBatchResult>> {
  if (!isBackupTable(table)) return fail("Unknown table");
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > MAX_ROWS) return fail("Invalid batch");
  const { supabase, userId } = await requireUser();
  const db = supabase as unknown as LooseDb;

  let clean: Record<string, unknown>[] = rows
    .filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === "object" && !Array.isArray(r) && isUuid((r as Record<string, unknown>).id))
    .map((r) => ({ ...cleanRow(table, r), user_id: userId }));
  const invalid = rows.length - clean.length;
  if (clean.length === 0) return { ok: true, data: { added: 0, skipped: invalid, reason: "Rows without a proper id" } };

  const insert = (batch: Record<string, unknown>[]) => db.from(table).upsert(batch, { onConflict: "id", ignoreDuplicates: true }).select("id");

  // Up to a few unknown columns get dropped and the batch retried.
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data, error } = await insert(clean);
    if (!error) {
      return { ok: true, data: { added: data?.length ?? 0, skipped: clean.length - (data?.length ?? 0) + invalid, reason: null } };
    }
    if (missingTable(error)) return { ok: true, data: { added: 0, skipped: rows.length, reason: "Not set up in this database yet" } };
    const column = error.code === "PGRST204" ? /'([a-z0-9_]+)' column/i.exec(error.message)?.[1] : undefined;
    if (!column || column === "id") break;
    clean = clean.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== column)));
  }

  // Something in the batch clashed (a name used twice, a missing parent): add what fits, one by one.
  let added = 0;
  let reason: string | null = null;
  for (const row of clean) {
    const { data, error } = await insert([row]);
    if (error) reason ??= explain(error);
    else added += data?.length ?? 0;
  }
  return { ok: true, data: { added, skipped: rows.length - added, reason } };
}

function explain(error: DbError): string {
  if (error.code === "23505") return "Some already exist under another name or id";
  if (error.code === "23503") return "Some belong to items that aren't here";
  if (error.code === "23514" || error.code === "22P02") return "Some have values this app doesn't accept";
  return "Some couldn't be added";
}
