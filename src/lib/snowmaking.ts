// Wet-bulb temperature and snowmaking feasibility.
//
// Wet-bulb is found by solving the psychrometric equation
//   e = es(Tw) − A·P·(T − Tw)·(1 + 0.000944·Tw)
// for Tw by bisection, where e = RH·es(T) is the actual vapour pressure,
// es is the Magnus saturation vapour pressure over water (WMO convention:
// weather stations report RH relative to water even below freezing) and
// A = 6.53e-4 K⁻¹ is the coefficient for a ventilated psychrometer.
// Pressure comes from the standard atmosphere at the given elevation, so
// high-altitude hills get the (small but real) wet-bulb drop they enjoy.

/** Magnus saturation vapour pressure over water, hPa. */
export function saturationVapourPressure(tempC: number): number {
  return 6.112 * Math.exp((17.62 * tempC) / (243.12 + tempC));
}

/** Standard-atmosphere station pressure at an elevation, hPa. */
export function pressureAtElevation(elevationM: number): number {
  return 1013.25 * (1 - 2.25577e-5 * elevationM) ** 5.25588;
}

const PSYCHROMETER_A = 6.53e-4;

/**
 * Wet-bulb temperature (°C) for a dry-bulb temperature (°C), relative
 * humidity (0–100 %) and elevation (m).
 */
export function wetBulbC(tempC: number, rhPercent: number, elevationM = 0): number {
  const rh = Math.min(Math.max(rhPercent, 0), 100) / 100;
  const e = rh * saturationVapourPressure(tempC);
  const p = pressureAtElevation(elevationM);
  // f(Tw) is increasing in Tw; f(T) = es(T)(1 − rh) ≥ 0, and well below T it is negative.
  const f = (tw: number) => saturationVapourPressure(tw) - PSYCHROMETER_A * p * (tempC - tw) * (1 + 0.000944 * tw) - e;
  let lo = tempC - 40;
  let hi = tempC;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

export const cToF = (c: number) => (c * 9) / 5 + 32;
export const fToC = (f: number) => ((f - 32) * 5) / 9;
export const ftToM = (ft: number) => ft * 0.3048;

export type SnowQuality = "good" | "marginal" | "impossible";

export interface SnowThresholds {
  /** Wet-bulb (°C) at or below which snowmaking is good. */
  goodMaxC: number;
  /** Wet-bulb (°C) at or below which snowmaking is still possible (marginal). */
  marginalMaxC: number;
}

// Rules of thumb used across the industry: without additives, snowmaking
// starts around −2.5 °C (27.5 °F) wet-bulb and is efficient below about
// −6.5 °C (20 °F). An ice-nucleating protein (e.g. the Pseudomonas syringae
// protein sold as Snomax) lets droplets freeze several degrees warmer,
// pushing both limits up by roughly 1.5–2.5 °C.
export const THRESHOLDS: Record<"plain" | "inp", SnowThresholds> = {
  plain: { goodMaxC: -6.5, marginalMaxC: -2.5 },
  inp: { goodMaxC: -4.5, marginalMaxC: -1 },
};

export function snowQuality(wetBulb: number, t: SnowThresholds): SnowQuality {
  if (wetBulb <= t.goodMaxC) return "good";
  if (wetBulb <= t.marginalMaxC) return "marginal";
  return "impossible";
}

type Rgb = [number, number, number];
const GREEN: Rgb = [34, 197, 94];
const YELLOW: Rgb = [250, 204, 21];
const RED: Rgb = [239, 68, 68];

const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as Rgb;

/**
 * Cell colour on a green → yellow → red gradient. Solid green a couple of
 * degrees inside the good zone, yellow mid-marginal, solid red just past
 * the marginal limit.
 */
export function qualityColour(wetBulb: number, t: SnowThresholds): string {
  const greenSolid = t.goodMaxC - 1.5;
  const yellowAt = (t.goodMaxC + t.marginalMaxC) / 2;
  const redSolid = t.marginalMaxC + 0.75;
  let rgb: Rgb;
  if (wetBulb <= greenSolid) rgb = GREEN;
  else if (wetBulb <= yellowAt) rgb = mix(GREEN, YELLOW, (wetBulb - greenSolid) / (yellowAt - greenSolid));
  else if (wetBulb <= redSolid) rgb = mix(YELLOW, RED, (wetBulb - yellowAt) / (redSolid - yellowAt));
  else rgb = RED;
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}
