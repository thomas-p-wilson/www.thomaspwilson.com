// Air filter classes across standards, one row per efficiency step.
//
// Rows run from least to most efficient. ISO 29463 is the finest-grained
// standard, so it sets the row count at the high end: each EN 1822 class
// covers the ISO 29463 groups that meet it but not the next EN 1822 class.
// Neighbouring cells with the same label merge into one tall cell on the page.

export type Tier = "coarse" | "fine" | "epa" | "hepa" | "ulpa";
export type ColumnKey = "iso16890" | "en779" | "merv" | "iso29461" | "en1822" | "iso29463";

export interface Cell {
  label: string;
  detail?: string;
}

/**
 * The particle sizes a row's grade is measured over. Coarse grades weigh the
 * test dust caught, which the biggest particles dominate. Fine grades average
 * efficiency over an ISO 16890 size band. EPA, HEPA and ULPA grades are the
 * efficiency at the most penetrating particle size (MPPS), the worst case,
 * so they hold at every size.
 */
export type SizeBand =
  | { kind: "dust" }
  | { kind: "band"; from: number; to: number; label: string }
  | { kind: "mpps" };

export interface FilterRow {
  tier: Tier;
  cells: Partial<Record<ColumnKey, Cell>>;
  size: SizeBand;
  /** Efficiency (%) over `size`, used for the "lets through" column. Absent for grades by weight. */
  efficiency?: { min: number; max?: number };
  use: string;
}

/** The logarithmic size axis shared by the size bars and the particle key, in µm. */
export const SIZE_AXIS = { min: 0.01, max: 100, ticks: [0.01, 0.1, 1, 10, 100] };
/** Where the most penetrating particle size usually falls for fibrous filter media. */
export const MPPS_RANGE = { from: 0.1, to: 0.3 };
/** What the dust-weight grades are dominated by. */
export const DUST_RANGE = { from: 10, to: 100 };

/** Position of a size on SIZE_AXIS, from 0 (smallest) to 1 (largest), clamped. */
export function sizePosition(um: number): number {
  const t = Math.log10(um / SIZE_AXIS.min) / Math.log10(SIZE_AXIS.max / SIZE_AXIS.min);
  return Math.min(Math.max(t, 0), 1);
}

export function sizeBandKey(size: SizeBand): string {
  return size.kind === "band" ? `${size.from}-${size.to}` : size.kind;
}

export function sizeBandText(size: SizeBand): string {
  if (size.kind === "dust") return "Coarse test dust, by weight";
  if (size.kind === "mpps") return `Every size; worst at ${MPPS_RANGE.from}–${MPPS_RANGE.to} µm`;
  return size.label;
}

/** Common airborne particles and their rough size ranges in µm, for the key under the table. */
export const PARTICLES: { label: string; from: number; to: number }[] = [
  { label: "Viruses", from: 0.02, to: 0.3 },
  { label: "Smoke and soot", from: 0.01, to: 1 },
  { label: "Bacteria", from: 0.3, to: 10 },
  { label: "Mould spores", from: 2, to: 20 },
  { label: "Dust mite debris", from: 10, to: 40 },
  { label: "Pollen", from: 10, to: 100 },
  { label: "Human hair (width)", from: 50, to: 100 },
];

function oneIn(penetration: number): string {
  const n = Math.round(100 / penetration);
  if (n >= 1_000_000) return `1 in ${n / 1_000_000} million`;
  return `1 in ${n.toLocaleString("en-US")}`;
}

function perHundred(penetration: number): string {
  return `${Math.round(penetration * 10) / 10}`;
}

/**
 * How many particles get through, from efficiency (%) bounds: "1 in 2,000"
 * for high efficiencies, "20–35 in 100" or "Up to 50 in 100" for lower ones.
 */
export function letsThrough(efficiency: { min: number; max?: number }): string {
  const worst = 100 - efficiency.min;
  if (efficiency.max === undefined) {
    return worst >= 10 ? `Up to ${perHundred(worst)} in 100` : oneIn(worst);
  }
  return `${perHundred(100 - efficiency.max)}–${perHundred(worst)} in 100`;
}

export interface Column {
  key: ColumnKey;
  title: string;
  subtitle: string;
  /** One sentence for the "How to read it" notes, following the title. */
  about: string;
}

export const TIERS: Record<Tier, { label: string; band: string; cell: string; active: string; swatch: string }> = {
  coarse: { label: "Coarse", band: "bg-amber-200 text-amber-950", cell: "bg-amber-50", active: "bg-amber-200", swatch: "bg-amber-200" },
  fine: { label: "Fine", band: "bg-lime-200 text-lime-950", cell: "bg-lime-50", active: "bg-lime-200", swatch: "bg-lime-200" },
  epa: { label: "EPA", band: "bg-sky-200 text-sky-950", cell: "bg-sky-50", active: "bg-sky-200", swatch: "bg-sky-200" },
  hepa: { label: "HEPA", band: "bg-indigo-200 text-indigo-950", cell: "bg-indigo-50", active: "bg-indigo-200", swatch: "bg-indigo-200" },
  ulpa: { label: "ULPA", band: "bg-violet-200 text-violet-950", cell: "bg-violet-50", active: "bg-violet-200", swatch: "bg-violet-200" },
};

export const COLUMNS: Column[] = [
  {
    key: "iso16890",
    title: "ISO 16890",
    subtitle: "General ventilation, since 2016",
    about:
      "sorts filters by the smallest particle size they catch at least half of: ePM1, ePM2.5 or ePM10, then the efficiency " +
      "in 5% steps, rounded down. A filter that catches less than half of PM10 is ISO Coarse and is rated by arrestance. " +
      "The labels shown are the ones usually quoted for each EN 779 class. Underneath is the range Eurovent measured on " +
      "real EN 779 filters (Recommendation 4/23), which is wider. It has no figures for the G classes.",
  },
  {
    key: "en779",
    title: "EN 779",
    subtitle: "Withdrawn in 2018",
    about:
      "grades coarse filters (G) by average arrestance of a test dust, and medium and fine filters (M, F) by average " +
      "efficiency at 0.4 µm. F classes also have a minimum efficiency after the media's charge is removed. ISO 16890 " +
      "replaced it, but G4, M5 and F7 are still on plenty of filter labels.",
  },
  {
    key: "merv",
    title: "MERV",
    subtitle: "ASHRAE 52.2, North America",
    about:
      "runs from 1 to 16 on the lowest efficiency a filter reaches across three particle-size bands between 0.3 and 10 µm. " +
      "No standards body publishes a MERV to EN 779 conversion, so this column follows the chart most manufacturers " +
      "reproduce. MERV stops at 16, just past fine filtration.",
  },
  {
    key: "iso29461",
    title: "ISO 29461",
    subtitle: "Gas turbine and compressor intakes",
    about:
      "classes T1–T9 use ISO 16890 tests: T1–T4 by arrestance, T5–T9 by ePM10, ePM2.5 and ePM1 minimums. T10–T13 " +
      "use ISO 29463 tests, at the same thresholds as E10, E11, E12 and H13. T7–T9 are only a loose match for F7–F9.",
  },
  {
    key: "en1822",
    title: "EN 1822",
    subtitle: "EPA, HEPA and ULPA, Europe",
    about:
      "grades by efficiency at the most penetrating particle size (MPPS), usually 0.1–0.3 µm. H and U filters are also " +
      "scanned for leaks, and every spot must meet the local efficiency.",
  },
  {
    key: "iso29463",
    title: "ISO 29463",
    subtitle: "EPA, HEPA and ULPA, 2024 edition",
    about:
      "uses the same MPPS method as EN 1822 with twice as many steps. The number counts the nines: ISO 35 H passes " +
      "99.95%. Each EN 1822 class covers the ISO groups that meet it but not the next one up. ISO 05 E and 10 E were " +
      "added in 2024. ISO 50 U is in the ULPA group, but it only meets H14.",
  },
];

const coarseUse = "Pre-filters, equipment protection, window air conditioners and basic home HVAC";
const mediumUse = "Better home HVAC, pre-filters for finer stages, warehouses and workshops";
const fineUse = "Supply air for offices, schools and homes, and the final stage in commercial air handlers";
const epaUse = "Final filters in hospitals, pharma, food and electronics plants, ahead of HEPA stages, and sub-HEPA room purifiers";
const hepaUse = "Operating theatres, isolation rooms, aseptic pharmaceutical areas, cleanrooms and nuclear containment";
const ulpaUse = "The cleanest cleanrooms, such as semiconductor fabs";

const DUST: SizeBand = { kind: "dust" };
const EPM10: SizeBand = { kind: "band", from: 0.3, to: 10, label: "0.3–10 µm (ePM10)" };
const EPM1: SizeBand = { kind: "band", from: 0.3, to: 1, label: "0.3–1 µm (ePM1)" };

const isoCoarse: Cell = { label: "ISO Coarse", detail: "Rated by arrestance" };
const tCoarse: Cell = { label: "T1–T4", detail: "By arrestance, 20% to ≥85%" };

const mpps = (overall: string, local?: string) => (local ? `≥${overall}% · local ≥${local}%` : `≥${overall}%`);

const hepaRow = (tier: Tier, en1822: Cell, iso29463: Cell, extra: Partial<Record<ColumnKey, Cell>>, use: string): FilterRow => ({
  tier,
  cells: { en1822, iso29463, ...extra },
  size: { kind: "mpps" },
  efficiency: { min: leadingPercent(iso29463) ?? 0 },
  use,
});

const E10: Cell = { label: "E10", detail: mpps("85") };
const E11: Cell = { label: "E11", detail: mpps("95") };
const E12: Cell = { label: "E12", detail: mpps("99.5") };
const H13: Cell = { label: "H13", detail: mpps("99.95", "99.75") };
const H14: Cell = { label: "H14", detail: mpps("99.995", "99.975") };
const U15: Cell = { label: "U15", detail: mpps("99.9995", "99.9975") };
const U16: Cell = { label: "U16", detail: mpps("99.99995", "99.99975") };
const U17: Cell = { label: "U17", detail: mpps("99.999995", "99.9999") };
const T10: Cell = { label: "T10", detail: "MPPS ≥85%" };
const T11: Cell = { label: "T11", detail: "MPPS ≥95%" };
const T12: Cell = { label: "T12", detail: "MPPS ≥99.5%" };
const T13: Cell = { label: "T13", detail: "MPPS ≥99.95%" };

export const FILTER_ROWS: FilterRow[] = [
  { tier: "coarse", cells: { iso16890: isoCoarse, en779: { label: "G1", detail: "Arrestance 50–65%" }, merv: { label: "MERV 1–2" }, iso29461: tCoarse }, size: DUST, use: coarseUse },
  { tier: "coarse", cells: { iso16890: isoCoarse, en779: { label: "G2", detail: "Arrestance 65–80%" }, merv: { label: "MERV 3–4" }, iso29461: tCoarse }, size: DUST, use: coarseUse },
  { tier: "coarse", cells: { iso16890: isoCoarse, en779: { label: "G3", detail: "Arrestance 80–90%" }, merv: { label: "MERV 5–6" }, iso29461: tCoarse }, size: DUST, use: coarseUse },
  { tier: "coarse", cells: { iso16890: isoCoarse, en779: { label: "G4", detail: "Arrestance ≥90%" }, merv: { label: "MERV 7–8" }, iso29461: tCoarse }, size: DUST, use: coarseUse },
  {
    tier: "fine",
    cells: {
      iso16890: { label: "ePM10 ≥50%", detail: "Eurovent: ePM10 40–70%" },
      en779: { label: "M5", detail: "Efficiency 40–60%" },
      merv: { label: "MERV 9–10" },
      iso29461: { label: "T5", detail: "ePM10 ≥50%" },
    },
    size: EPM10,
    efficiency: { min: 50 },
    use: mediumUse,
  },
  {
    tier: "fine",
    cells: {
      iso16890: { label: "ePM10 60–80%", detail: "Eurovent: ePM2.5 only 20–50%" },
      en779: { label: "M6", detail: "Efficiency 60–80%" },
      merv: { label: "MERV 11–12" },
      iso29461: { label: "T6", detail: "ePM2.5 min ≥50%" },
    },
    size: EPM10,
    efficiency: { min: 60, max: 80 },
    use: mediumUse,
  },
  {
    tier: "fine",
    cells: {
      iso16890: { label: "ePM1 50–65%", detail: "Eurovent: ePM1 40–65%" },
      en779: { label: "F7", detail: "Efficiency 80–90%, min 35%" },
      merv: { label: "MERV 13" },
      iso29461: { label: "T7", detail: "ePM1 min ≥50%" },
    },
    size: EPM1,
    efficiency: { min: 50, max: 65 },
    use: fineUse,
  },
  {
    tier: "fine",
    cells: {
      iso16890: { label: "ePM1 65–80%", detail: "Eurovent: ePM1 65–90%" },
      en779: { label: "F8", detail: "Efficiency 90–95%, min 55%" },
      merv: { label: "MERV 14" },
      iso29461: { label: "T8", detail: "ePM1 min ≥70%" },
    },
    size: EPM1,
    efficiency: { min: 65, max: 80 },
    use: fineUse,
  },
  {
    tier: "fine",
    cells: {
      iso16890: { label: "ePM1 ≥80%", detail: "Eurovent: ePM1 80–90%" },
      en779: { label: "F9", detail: "Efficiency ≥95%, min 70%" },
      merv: { label: "MERV 15" },
      iso29461: { label: "T9", detail: "ePM1 min ≥85%" },
    },
    size: EPM1,
    efficiency: { min: 80 },
    use: fineUse,
  },
  hepaRow("epa", E10, { label: "ISO 05 E", detail: mpps("85") }, { merv: { label: "MERV 16" }, iso29461: T10 }, epaUse),
  hepaRow("epa", E10, { label: "ISO 10 E", detail: mpps("90") }, { iso29461: T10 }, epaUse),
  hepaRow("epa", E11, { label: "ISO 15 E", detail: mpps("95") }, { iso29461: T11 }, epaUse),
  hepaRow("epa", E11, { label: "ISO 20 E", detail: mpps("99") }, { iso29461: T11 }, epaUse),
  hepaRow("epa", E12, { label: "ISO 25 E", detail: mpps("99.5") }, { iso29461: T12 }, epaUse),
  hepaRow("epa", E12, { label: "ISO 30 E", detail: mpps("99.9") }, { iso29461: T12 }, epaUse),
  hepaRow("hepa", H13, { label: "ISO 35 H", detail: mpps("99.95", "99.75") }, { iso29461: T13 }, hepaUse),
  hepaRow("hepa", H13, { label: "ISO 40 H", detail: mpps("99.99", "99.95") }, { iso29461: T13 }, hepaUse),
  hepaRow("hepa", H14, { label: "ISO 45 H", detail: mpps("99.995", "99.975") }, {}, hepaUse),
  hepaRow("hepa", H14, { label: "ISO 50 U", detail: mpps("99.999", "99.995") }, {}, hepaUse),
  hepaRow("ulpa", U15, { label: "ISO 55 U", detail: mpps("99.9995", "99.9975") }, {}, ulpaUse),
  hepaRow("ulpa", U15, { label: "ISO 60 U", detail: mpps("99.9999", "99.9995") }, {}, ulpaUse),
  hepaRow("ulpa", U16, { label: "ISO 65 U", detail: mpps("99.99995", "99.99975") }, {}, ulpaUse),
  hepaRow("ulpa", U16, { label: "ISO 70 U", detail: mpps("99.99999", "99.9999") }, {}, ulpaUse),
  hepaRow("ulpa", U17, { label: "ISO 75 U", detail: mpps("99.999995", "99.9999") }, {}, ulpaUse),
];

/** The first percentage in a cell's detail, e.g. 99.95 from "≥99.95% · local ≥99.75%". */
export function leadingPercent(cell: Cell | undefined): number | undefined {
  const match = cell?.detail?.match(/(\d+(?:\.\d+)?)%/);
  return match ? Number(match[1]) : undefined;
}
