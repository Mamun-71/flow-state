import { describe, expect, it } from "vitest";
import { stateOf } from "@/lib/db-step-rules";

describe("stateOf", () => {
  it("is done when every check worked (the function's own error counts as working)", () => {
    expect(stateOf([null, null])).toBe("done");
    expect(stateOf([{ code: "P0001" }])).toBe("done");
  });

  it("is missing when a table, column or function isn't there", () => {
    expect(stateOf([null, { code: "PGRST205" }])).toBe("missing");
    expect(stateOf([{ code: "42703" }])).toBe("missing");
    expect(stateOf([{ code: "PGRST202" }])).toBe("missing");
  });

  it("can't tell on other errors", () => {
    expect(stateOf([{ code: "08006" }])).toBe("unknown");
  });
});
