import { describe, expect, it } from "vitest";
import { cToF, pressureAtElevation, qualityColour, snowQuality, THRESHOLDS, wetBulbC } from "./snowmaking";

describe("wetBulbC", () => {
  it("equals dry-bulb at 100 % humidity", () => {
    expect(wetBulbC(-5, 100)).toBeCloseTo(-5, 3);
    expect(wetBulbC(2, 100)).toBeCloseTo(2, 3);
  });

  it("matches published psychrometric values", () => {
    // 20 °C / 50 % at sea level → ~13.7 °C wet-bulb.
    expect(wetBulbC(20, 50)).toBeCloseTo(13.7, 0);
    // 32 °F / 40 % → about 26 °F (−3.4 °C) wet-bulb on NWS-style calculators.
    expect(wetBulbC(0, 40)).toBeCloseTo(-3.45, 1);
  });

  it("drops with elevation", () => {
    expect(wetBulbC(0, 40, 2500)).toBeLessThan(wetBulbC(0, 40, 0));
    expect(pressureAtElevation(0)).toBeCloseTo(1013.25, 2);
  });
});

describe("snowQuality", () => {
  it("classifies wet-bulb against thresholds", () => {
    expect(snowQuality(-8, THRESHOLDS.plain)).toBe("good");
    expect(snowQuality(-4, THRESHOLDS.plain)).toBe("marginal");
    expect(snowQuality(-1.5, THRESHOLDS.plain)).toBe("impossible");
    expect(snowQuality(-1.5, THRESHOLDS.inp)).toBe("marginal");
  });

  it("colours extremes solid green and red", () => {
    expect(qualityColour(-15, THRESHOLDS.plain)).toBe("rgb(34, 197, 94)");
    expect(qualityColour(5, THRESHOLDS.plain)).toBe("rgb(239, 68, 68)");
  });

  it("converts units", () => {
    expect(cToF(-6.5)).toBeCloseTo(20.3, 1);
  });
});
