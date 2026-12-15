export type StepState = "done" | "missing" | "unknown";

/** Codes meaning "that table, column or function isn't there". */
const MISSING = new Set(["PGRST205", "42P01", "PGRST204", "42703", "PGRST202", "42883"]);

/** P0001 is the function's own "Task not found": it exists. */
export function stateOf(errors: ({ code?: string } | null)[]): StepState {
  if (errors.some((e) => e?.code && MISSING.has(e.code))) return "missing";
  if (errors.every((e) => !e || e.code === "P0001")) return "done";
  return "unknown";
}
