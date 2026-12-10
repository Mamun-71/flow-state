"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { fail, fromDbError, fromZodError, type ActionResult } from "@/lib/action-result";
import { dateSchema, idSchema } from "@/lib/validation";
import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES } from "@/lib/money-rules";
import { advance } from "@/lib/repeat-rules";
import { missingTable } from "@/lib/modules-data";

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional();
const poisha = z.number().int().min(1, "Enter an amount").max(100_000_000_000, "That's too large");

/** One click to start: Cash, bKash, Nagad and Bank, plus common categories. */
export async function seedMoneyDefaults(): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { count } = await supabase.from("money_accounts").select("id", { count: "exact", head: true });
  if (!count) {
    const { error } = await supabase.from("money_accounts").insert(DEFAULT_ACCOUNTS.map((a, i) => ({ ...a, sort_order: i })));
    if (error) return fromDbError(error, "Couldn't create the accounts.");
  }
  const { data: existing } = await supabase.from("money_categories").select("name, kind");
  const have = new Set((existing ?? []).map((c) => `${c.kind}:${c.name}`));
  const missing = DEFAULT_CATEGORIES.filter((c) => !have.has(`${c.kind}:${c.name}`));
  if (missing.length) {
    const { error } = await supabase.from("money_categories").insert(missing);
    if (error) return fromDbError(error, "Couldn't create the categories.");
  }
  refresh();
  return { ok: true };
}

// ── Accounts ─────────────────────────────────────────────────

const accountSchema = z.object({
  name: z.string().trim().min(1, "Name the account").max(60),
  kind: z.enum(["cash", "mfs", "bank", "card", "savings"]),
  openingPoisha: z.number().int().min(-100_000_000_000).max(100_000_000_000),
  color,
});
export type AccountInput = z.input<typeof accountSchema>;

export async function saveAccount(id: string | null, input: AccountInput): Promise<ActionResult> {
  if (id !== null && !idSchema.safeParse(id).success) return fail("Invalid account");
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const v = parsed.data;
  const row = { name: v.name, kind: v.kind, opening_poisha: v.openingPoisha, color: v.color ?? null };
  const { supabase } = await requireUser();
  const { error } = id ? await supabase.from("money_accounts").update(row).eq("id", id) : await supabase.from("money_accounts").insert(row);
  if (error) return fromDbError(error, "Couldn't save the account.");
  refresh();
  return { ok: true };
}

export async function setAccountArchived(id: string, archived: boolean): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid account");
  const { supabase } = await requireUser();
  const { error } = await supabase.from("money_accounts").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id);
  if (error) return fromDbError(error, "Couldn't update the account.");
  refresh();
  return { ok: true };
}

export async function deleteAccount(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid account");
  const { supabase } = await requireUser();
  const { count } = await supabase
    .from("money_entries")
    .select("id", { count: "exact", head: true })
    .or(`account_id.eq.${id},to_account_id.eq.${id}`);
  if (count) return fail(`It has ${count} ${count === 1 ? "entry" : "entries"}. Archive it instead to keep the history.`);
  const { error } = await supabase.from("money_accounts").delete().eq("id", id);
  if (error) return fromDbError(error, "Couldn't delete the account.");
  refresh();
  return { ok: true };
}

// ── Categories & budgets ─────────────────────────────────────

export async function createMoneyCategory(input: { name: string; kind: "income" | "expense"; color?: string | null }): Promise<ActionResult> {
  const parsed = z
    .object({ name: z.string().trim().min(1, "Name the category").max(60), kind: z.enum(["income", "expense"]), color })
    .safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("money_categories").insert({ ...parsed.data, color: parsed.data.color ?? null });
  if (error) return fromDbError(error, "Couldn't add the category.");
  refresh();
  return { ok: true };
}

export async function deleteMoneyCategory(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid category");
  const { supabase } = await requireUser();
  const { count } = await supabase.from("money_entries").select("id", { count: "exact", head: true }).eq("category_id", id);
  if (count) return fail(`${count} ${count === 1 ? "entry uses" : "entries use"} this category.`);
  const { error } = await supabase.from("money_categories").delete().eq("id", id);
  if (error) return fromDbError(error, "Couldn't delete the category.");
  refresh();
  return { ok: true };
}

/** Set (or clear, with null) a category's monthly budget. */
export async function setBudget(categoryId: string, limitPoisha: number | null): Promise<ActionResult> {
  if (!idSchema.safeParse(categoryId).success) return fail("Invalid category");
  const { supabase } = await requireUser();
  if (limitPoisha === null) {
    const { error } = await supabase.from("money_budgets").delete().eq("category_id", categoryId);
    if (error) return fromDbError(error, "Couldn't clear the budget.");
  } else {
    if (!poisha.safeParse(limitPoisha).success) return fail("Enter a budget amount");
    const { error } = await supabase
      .from("money_budgets")
      .upsert({ category_id: categoryId, limit_poisha: limitPoisha }, { onConflict: "user_id,category_id" });
    if (error) return fromDbError(error, "Couldn't save the budget.");
  }
  refresh();
  return { ok: true };
}

// ── Entries ──────────────────────────────────────────────────

const entrySchema = z
  .object({
    kind: z.enum(["income", "expense", "transfer"]),
    amountPoisha: poisha,
    feePoisha: z.number().int().min(0).max(100_000_000_000).default(0),
    accountId: idSchema,
    toAccountId: idSchema.nullable(),
    categoryId: idSchema.nullable(),
    day: dateSchema,
    note: z
      .string()
      .trim()
      .max(300, "Up to 300 characters")
      .optional()
      .transform((v) => (v ? v : null)),
    // New entries only: make it repeat from this date.
    repeat: z.enum(["weekly", "monthly", "yearly"]).nullable().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "transfer") {
      if (!v.toAccountId) ctx.addIssue({ code: "custom", path: ["toAccountId"], message: "Pick where the money goes" });
      else if (v.toAccountId === v.accountId) ctx.addIssue({ code: "custom", path: ["toAccountId"], message: "Pick a different account" });
    }
  });
export type EntryInput = z.input<typeof entrySchema>;

export async function saveEntry(id: string | null, input: EntryInput): Promise<ActionResult> {
  if (id !== null && !idSchema.safeParse(id).success) return fail("Invalid entry");
  const parsed = entrySchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const v = parsed.data;
  const transfer = v.kind === "transfer";
  const row = {
    kind: v.kind,
    amount_poisha: v.amountPoisha,
    fee_poisha: transfer ? v.feePoisha : 0,
    account_id: v.accountId,
    to_account_id: transfer ? v.toAccountId : null,
    category_id: transfer ? null : v.categoryId,
    day: v.day,
    note: v.note,
  };
  const { supabase } = await requireUser();
  if (!id && v.repeat) {
    // The template first, then this entry as its first occurrence.
    const anchor = Number(v.day.slice(8, 10));
    const { data: template, error: tError } = await supabase
      .from("money_recurring")
      .insert({
        kind: row.kind,
        amount_poisha: row.amount_poisha,
        fee_poisha: row.fee_poisha,
        account_id: row.account_id,
        to_account_id: row.to_account_id,
        category_id: row.category_id,
        note: row.note,
        every: v.repeat,
        anchor_day: anchor,
        next_day: advance(v.day, v.repeat, anchor),
      })
      .select("id")
      .single();
    if (missingTable(tError)) return fail("Repeating entries need a one-time database step (009_repeats.sql).");
    if (tError) return fromDbError(tError, "Couldn't set up the repeat.");
    const { error } = await supabase.from("money_entries").insert({ ...row, recurring_id: template.id });
    if (error) {
      await supabase.from("money_recurring").delete().eq("id", template.id);
      return fromDbError(error, "Couldn't save the entry.");
    }
    refresh();
    return { ok: true };
  }
  const { error } = id ? await supabase.from("money_entries").update(row).eq("id", id) : await supabase.from("money_entries").insert(row);
  if (error) return fromDbError(error, "Couldn't save the entry.");
  refresh();
  return { ok: true };
}

export async function deleteEntry(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid entry");
  const { supabase } = await requireUser();
  const { error } = await supabase.from("money_entries").delete().eq("id", id);
  if (error) return fromDbError(error, "Couldn't delete the entry.");
  refresh();
  return { ok: true };
}

/** Stop a repeating entry. The entries it already added stay. */
export async function stopRecurring(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid repeat");
  const { supabase } = await requireUser();
  const { error } = await supabase.from("money_recurring").delete().eq("id", id);
  if (error) return fromDbError(error, "Couldn't stop it.");
  refresh();
  return { ok: true };
}
