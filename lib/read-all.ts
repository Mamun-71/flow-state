/**
 * Supabase returns at most 1000 rows per request: read every page. The first page comes
 * alone (most reads fit in it); after a full page, the next few are asked for at once
 * instead of one after another.
 */
export async function readAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const SIZE = 1000;
  const BATCH = 4;
  const get = async (n: number) => {
    const { data, error } = await page(n * SIZE, n * SIZE + SIZE - 1);
    if (error) throw error;
    return data ?? [];
  };
  const rows = await get(0);
  if (rows.length < SIZE) return rows;
  for (let next = 1; ; next += BATCH) {
    const pages = await Promise.all(Array.from({ length: BATCH }, (_, i) => get(next + i)));
    for (const p of pages) {
      rows.push(...p);
      if (p.length < SIZE) return rows;
    }
  }
}
