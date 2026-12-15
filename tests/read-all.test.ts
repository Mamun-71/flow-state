import { describe, expect, it } from "vitest";
import { readAll } from "@/lib/read-all";

/** A fake table of `total` rows, recording which ranges were asked for. */
function table(total: number) {
  const asked: number[] = [];
  const page = async (from: number, to: number) => {
    asked.push(from);
    const data = Array.from({ length: Math.max(0, Math.min(to, total - 1) - from + 1) }, (_, i) => from + i);
    return { data, error: null };
  };
  return { asked, page };
}

describe("readAll", () => {
  it("makes one request when everything fits in the first page", async () => {
    const t = table(10);
    expect(await readAll(t.page)).toHaveLength(10);
    expect(t.asked).toEqual([0]);
  });

  it("reads every row, in order, past many pages", async () => {
    const t = table(5500);
    const rows = await readAll(t.page);
    expect(rows).toHaveLength(5500);
    expect(rows.every((r, i) => r === i)).toBe(true);
    // First page, then 4 at once: 1 + 4 + 4 requests at most.
    expect(t.asked.length).toBeLessThanOrEqual(9);
  });

  it("stops at an exact multiple of the page size", async () => {
    const t = table(2000);
    expect(await readAll(t.page)).toHaveLength(2000);
  });

  it("throws the database error", async () => {
    await expect(readAll(async () => ({ data: null, error: { message: "boom" } }))).rejects.toMatchObject({ message: "boom" });
  });
});
