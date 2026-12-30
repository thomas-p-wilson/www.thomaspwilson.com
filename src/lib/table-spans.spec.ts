import { describe, expect, it } from "vitest";
import { rowSpans } from "./table-spans";

describe("rowSpans", () => {
  it("merges runs of equal neighbours, blanks included", () => {
    expect(rowSpans(["a", "a", "b", undefined, undefined, "a"])).toEqual([2, 0, 1, 2, 0, 1]);
  });

  it("handles empty and single-row columns", () => {
    expect(rowSpans([])).toEqual([]);
    expect(rowSpans(["x"])).toEqual([1]);
  });
});
