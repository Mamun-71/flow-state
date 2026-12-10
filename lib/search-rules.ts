/** Shortest and longest search the app will run. */
export const MIN_QUERY = 2;
export const MAX_QUERY = 100;

/** Trimmed, collapsed and capped; "" when too short to search. */
export function cleanQuery(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const q = raw.trim().replace(/\s+/g, " ").slice(0, MAX_QUERY);
  return q.length >= MIN_QUERY ? q : "";
}

/**
 * An ILIKE pattern that matches the words literally: %, _ and \ are escaped, and
 * PostgREST's * wildcard is dropped, so "50%" finds "50%" and not "500".
 */
export function likePattern(q: string): string {
  return `%${q.replace(/\*/g, "").replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export type Snippet = { before: string; match: string; after: string };

/**
 * The part of `text` around the first match, cut at word boundaries, for showing a hit.
 * Returns the start of the text (no match) when the hit was in another field.
 */
export function snippet(text: string | null | undefined, q: string, radius = 60): Snippet | null {
  const flat = (text ?? "").replace(/\s+/g, " ").trim();
  if (!flat) return null;
  const at = flat.toLowerCase().indexOf(q.toLowerCase());
  if (at < 0) return { before: "", match: "", after: flat.length > radius * 2 ? `${cutEnd(flat, radius * 2)}…` : flat };
  let from = Math.max(0, at - radius);
  let to = Math.min(flat.length, at + q.length + radius);
  if (from > 0) from = flat.indexOf(" ", from) + 1 || from;
  if (to < flat.length) to = flat.lastIndexOf(" ", to) > at + q.length ? flat.lastIndexOf(" ", to) : to;
  return {
    before: (from > 0 ? "…" : "") + flat.slice(from, at),
    match: flat.slice(at, at + q.length),
    after: flat.slice(at + q.length, to) + (to < flat.length ? "…" : ""),
  };
}

function cutEnd(s: string, n: number) {
  const cut = s.lastIndexOf(" ", n);
  return s.slice(0, cut > n / 2 ? cut : n);
}
