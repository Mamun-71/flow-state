import { describe, expect, it } from "vitest";
import { cleanQuery, likePattern, snippet } from "@/lib/search-rules";

describe("cleanQuery", () => {
  it("trims and collapses spaces", () => {
    expect(cleanQuery("  electric   bill ")).toBe("electric bill");
  });
  it("ignores searches that are too short or not text", () => {
    expect(cleanQuery("a")).toBe("");
    expect(cleanQuery(" ")).toBe("");
    expect(cleanQuery(["bill"])).toBe("");
    expect(cleanQuery(undefined)).toBe("");
  });
  it("caps very long searches", () => {
    expect(cleanQuery("x".repeat(500))).toHaveLength(100);
  });
});

describe("likePattern", () => {
  it("wraps the words for a contains-match", () => {
    expect(likePattern("bill")).toBe("%bill%");
  });
  it("matches %, _ and backslashes literally", () => {
    expect(likePattern("50%")).toBe("%50\\%%");
    expect(likePattern("a_b")).toBe("%a\\_b%");
    expect(likePattern("c:\\x")).toBe("%c:\\\\x%");
  });
  it("drops the * wildcard", () => {
    expect(likePattern("bi*ll")).toBe("%bill%");
  });
});

describe("snippet", () => {
  const text = "Went to the market in the morning. Paid the electricity bill at the bank, then studied math for two hours before lunch with friends.";

  it("shows the words around the match, keeping its case", () => {
    const s = snippet(text, "ELECTRICITY", 20)!;
    expect(s.match).toBe("electricity");
    expect(s.before.startsWith("…")).toBe(true);
    expect(s.after.endsWith("…")).toBe(true);
    expect(`${s.before}${s.match}${s.after}`).toContain("Paid the electricity bill");
  });

  it("doesn't cut words in half", () => {
    const s = snippet(text, "bank", 15)!;
    expect(s.before).toMatch(/^… ?\S/);
    expect(s.before.slice(1).trim().split(" ")[0]).not.toBe("");
    expect(text).toContain(s.before.replace("…", "").trim());
    expect(text).toContain(s.after.replace("…", "").trim());
  });

  it("falls back to the start of the text when the match is elsewhere", () => {
    expect(snippet("Short body", "title words")).toEqual({ before: "", match: "", after: "Short body" });
    expect(snippet(text, "zzz", 20)!.after.endsWith("…")).toBe(true);
  });

  it("is empty for empty text", () => {
    expect(snippet("   ", "x")).toBeNull();
    expect(snippet(null, "x")).toBeNull();
  });
});
