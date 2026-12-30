import { describe, expect, it } from "vitest";
import { COLUMNS, FILTER_ROWS, leadingPercent, sizePosition, TIERS } from "./filter-classes";
import { rowSpans } from "./table-spans";

const runs = (values: (string | undefined)[]) => values.filter((v, i) => v !== undefined && rowSpans(values)[i] > 0);

describe("filter class table", () => {
  it("keeps every tier, and every class in each column, in one unbroken run", () => {
    const tiers = FILTER_ROWS.map((r) => r.tier);
    expect(runs(tiers)).toEqual(Object.keys(TIERS));
    for (const col of COLUMNS) {
      const labels = runs(FILTER_ROWS.map((r) => r.cells[col.key]?.label));
      expect(new Set(labels).size, `${col.key} has a class split across rows`).toBe(labels.length);
    }
  });

  it("orders the MPPS classes by rising efficiency", () => {
    const iso = FILTER_ROWS.map((r) => leadingPercent(r.cells.iso29463)).filter((v) => v !== undefined);
    expect(iso).toHaveLength(15);
    expect([...iso].sort((a, b) => a - b)).toEqual(iso);
  });

  it("puts each ISO 29463 group under the EN 1822 class it meets but not the next one", () => {
    const en1822 = FILTER_ROWS.filter((r) => r.cells.en1822);
    const classes = [...new Set(en1822.map((r) => r.cells.en1822?.label))].map(
      (label) => leadingPercent(en1822.find((r) => r.cells.en1822?.label === label)?.cells.en1822) ?? 0,
    );
    for (const row of en1822) {
      const iso = leadingPercent(row.cells.iso29463) ?? 0;
      const own = leadingPercent(row.cells.en1822) ?? 0;
      const next = classes.find((c) => c > own) ?? 100;
      expect(iso, row.cells.iso29463?.label).toBeGreaterThanOrEqual(own);
      expect(iso, row.cells.iso29463?.label).toBeLessThan(next);
    }
  });

  it("matches ISO 29461 T10–T13 to the EN 1822 thresholds", () => {
    for (const row of FILTER_ROWS.filter((r) => r.cells.iso29461?.label.match(/^T1[0-3]$/))) {
      expect(leadingPercent(row.cells.iso29461)).toBe(leadingPercent(row.cells.en1822));
    }
  });
});

describe("sizePosition", () => {
  it("spaces decades evenly and clamps the ends", () => {
    expect(sizePosition(0.01)).toBe(0);
    expect(sizePosition(1)).toBeCloseTo(0.5);
    expect(sizePosition(100)).toBe(1);
    expect(sizePosition(1000)).toBe(1);
  });
});
