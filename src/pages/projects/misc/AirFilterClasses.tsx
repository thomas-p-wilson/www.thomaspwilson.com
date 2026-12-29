import { useMemo, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  COLUMNS, DUST_RANGE, FILTER_ROWS, letsThrough, MPPS_RANGE, PARTICLES, SIZE_AXIS, sizeBandKey, sizeBandText, sizePosition,
  TIERS, type ColumnKey, type SizeBand, type Tier,
} from "@/lib/filter-classes";
import { rowSpans } from "@/lib/table-spans";

type SpanKey = ColumnKey | "tier" | "size" | "through" | "use";

const SPAN_KEYS: SpanKey[] = ["tier", "size", "through", ...COLUMNS.map((c) => c.key), "use"];

const spanValue = (row: (typeof FILTER_ROWS)[number], key: SpanKey): string | undefined => {
  if (key === "tier") return row.tier;
  if (key === "size") return sizeBandKey(row.size);
  if (key === "through") return row.efficiency && letsThrough(row.efficiency);
  if (key === "use") return row.use;
  return row.cells[key]?.label;
};

const HEAD = "sticky top-0 z-20 bg-slate-100 px-3 py-2 text-left font-semibold text-slate-700 border-b border-slate-300 align-bottom";

export default function AirFilterClasses() {
  // The row under the pointer (or last tapped). Merged cells light up when
  // any row they cover is active, so a whole equivalence reads across.
  const [active, setActive] = useState<number | null>(null);

  const spans = useMemo(() => {
    const out = {} as Record<SpanKey, number[]>;
    for (const key of SPAN_KEYS) {
      out[key] = rowSpans(FILTER_ROWS.map((row) => spanValue(row, key)));
    }
    return out;
  }, []);

  const covers = (key: SpanKey, start: number) =>
    active !== null && active >= start && active < start + spans[key][start];

  // Blank cells stay neutral: a dash spanning two tiers belongs to neither.
  const cellClass = (key: SpanKey, r: number, tier: Tier, blank = false) =>
    `px-3 py-2 align-middle border-b border-slate-200 ${blank ? "bg-white" : covers(key, r) ? TIERS[tier].active : TIERS[tier].cell}`;

  return (
    <div className="bg-gradient-to-b from-slate-50 to-white py-12">
      <div className="max-w-7xl mx-auto px-6">
        <div className="mb-8">
          <Link to="/projects/misc" className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" />
            Back to Misc Projects
          </Link>
        </div>
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-light text-slate-900 mb-4">Air Filter Class Comparison</h1>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto">
            Six standards grade air filters six different ways. This lines them up in one table, from coarse pre-filters to
            the ULPA filters used in semiconductor cleanrooms.
          </p>
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.2 }} className="space-y-6">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex flex-wrap gap-4 text-sm text-slate-700">
                {(Object.keys(TIERS) as Tier[]).map((tier) => (
                  <span key={tier} className="inline-flex items-center gap-2">
                    <span className={`inline-block w-4 h-4 rounded ${TIERS[tier].swatch}`} />
                    {TIERS[tier].label}
                  </span>
                ))}
              </div>
              <div className="overflow-auto max-h-[80vh] rounded-lg border border-slate-200">
                <table className="w-full border-separate border-spacing-0 text-sm" onMouseLeave={() => setActive(null)}>
                  <thead>
                    <tr>
                      <th className="sticky top-0 left-0 z-30 bg-slate-100 px-3 py-2 text-left font-semibold text-slate-700 border-b border-slate-300">
                        Tier
                      </th>
                      <th className={HEAD}>
                        Size graded
                        <div className="text-xs font-normal text-slate-500 mb-1">Particle diameter, µm</div>
                        <SizeAxisLabels />
                      </th>
                      <th className={HEAD}>
                        Lets through
                        <div className="text-xs font-normal text-slate-500">Of particles that size</div>
                      </th>
                      {COLUMNS.map((col) => (
                        <th key={col.key} className={`${HEAD} whitespace-nowrap`}>
                          {col.title}
                          <div className="text-xs font-normal text-slate-500">{col.subtitle}</div>
                        </th>
                      ))}
                      <th className={HEAD}>
                        Typical use
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {FILTER_ROWS.map((row, r) => (
                      <tr key={`${row.cells.en779?.label ?? ""}${row.cells.iso29463?.label ?? ""}${r}`} onMouseEnter={() => setActive(r)} onClick={() => setActive(r)}>
                        {spans.tier[r] > 0 && (
                          <th
                            rowSpan={spans.tier[r]}
                            scope="rowgroup"
                            className={`sticky left-0 z-10 px-3 py-2 text-left font-semibold border-b border-slate-200 ${TIERS[row.tier].band}`}
                          >
                            {TIERS[row.tier].label}
                          </th>
                        )}
                        {spans.size[r] > 0 && (
                          <td rowSpan={spans.size[r]} className={cellClass("size", r, row.tier)}>
                            <SizeBar size={row.size} />
                            <div className="text-xs text-slate-600 mt-1 whitespace-nowrap">{sizeBandText(row.size)}</div>
                          </td>
                        )}
                        {spans.through[r] > 0 && (
                          <td rowSpan={spans.through[r]} className={`${cellClass("through", r, row.tier, !row.efficiency)} whitespace-nowrap`}>
                            {row.efficiency ? (
                              <span className="font-semibold text-slate-900">{letsThrough(row.efficiency)}</span>
                            ) : (
                              <span className="text-xs text-slate-500">Graded by weight</span>
                            )}
                          </td>
                        )}
                        {COLUMNS.map((col) => {
                          if (spans[col.key][r] === 0) return null;
                          const cell = row.cells[col.key];
                          return (
                            <td key={col.key} rowSpan={spans[col.key][r]} className={cellClass(col.key, r, row.tier, !cell)}>
                              {cell ? (
                                <>
                                  <div className="font-semibold text-slate-900 whitespace-nowrap">{cell.label}</div>
                                  {cell.detail && <div className="text-xs text-slate-600 min-w-28">{cell.detail}</div>}
                                </>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          );
                        })}
                        {spans.use[r] > 0 && (
                          <td rowSpan={spans.use[r]} className={`${cellClass("use", r, row.tier)} text-slate-700 min-w-44`}>
                            {row.use}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-sm text-slate-500">
                Hover over or tap a row to highlight its equivalents. A dash means the standard doesn't grade filters at that
                level.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>What those sizes are</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <ParticleKey />
              <p className="text-sm text-slate-600">
                Sizes are rough ranges. Viruses rarely travel alone: they ride in droplets and dried residue from breath,
                coughs and sneezes, which are mostly 0.5 µm and up.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Why HEPA catches small particles too</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-slate-600">
              <p>
                A filter isn't a sieve. Big particles can't follow the air around fibres and slam into them. Very small ones
                jitter about from collisions with air molecules (Brownian motion) and wander into fibres. Particles in between,
                roughly {MPPS_RANGE.from}–{MPPS_RANGE.to} µm for most filter media, are too heavy to wander much and too light
                to slam into anything, so they get through most easily. That size is the most penetrating particle size
                (MPPS).
              </p>
              <p>
                EPA, HEPA and ULPA filters are graded at exactly that worst-case size. An H13 that stops 99.95% of particles
                at its MPPS stops even more of everything larger and smaller, so its grade holds across the whole size scale.
                Coarse and fine filters are graded differently: coarse ones by the weight of test dust they catch, which the
                largest particles dominate, and fine ones by their average efficiency across a size band.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>How to read it</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-slate-600">
              {COLUMNS.map((col) => (
                <p key={col.key}>
                  <span className="font-semibold text-slate-800">{col.title}</span> {col.about}
                </p>
              ))}
              <p>
                The standards test with different aerosols, particle sizes and loading, so a filter's grade under one
                doesn't fix its grade under another. Treat each row as a rough equivalence, and check a filter's own test
                report when the exact grade matters.
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

const BAR_WIDTH = 150;
const x = (um: number) => sizePosition(um) * BAR_WIDTH;

/** Tick labels for the size axis, lined up with the bars in the column below. */
function SizeAxisLabels() {
  return (
    <div className="relative h-4 text-[10px] font-normal text-slate-500" style={{ width: BAR_WIDTH }}>
      {SIZE_AXIS.ticks.map((t, i) => (
        <span
          key={t}
          className="absolute top-0"
          style={{
            left: x(t),
            transform: i === 0 ? "none" : i === SIZE_AXIS.ticks.length - 1 ? "translateX(-100%)" : "translateX(-50%)",
          }}
        >
          {t}
        </span>
      ))}
    </div>
  );
}

/** The part of the log size axis a row's grade covers. */
function SizeBar({ size }: { size: SizeBand }) {
  return (
    <svg width={BAR_WIDTH} height={14} role="img" aria-label={sizeBandText(size)} className="block">
      <rect x={0} y={4} width={BAR_WIDTH} height={6} rx={3} className="fill-slate-200" />
      {size.kind === "band" && <rect x={x(size.from)} y={2} width={x(size.to) - x(size.from)} height={10} rx={2} className="fill-blue-600" />}
      {size.kind === "dust" && (
        <rect x={x(DUST_RANGE.from)} y={2} width={x(DUST_RANGE.to) - x(DUST_RANGE.from)} height={10} rx={2} className="fill-amber-600" />
      )}
      {size.kind === "mpps" && (
        <>
          <rect x={0} y={2} width={BAR_WIDTH} height={10} rx={2} className="fill-indigo-400" />
          <rect x={x(MPPS_RANGE.from)} y={0} width={x(MPPS_RANGE.to) - x(MPPS_RANGE.from)} height={14} className="fill-indigo-900" />
        </>
      )}
      {SIZE_AXIS.ticks.slice(1, -1).map((t) => (
        <line key={t} x1={x(t)} x2={x(t)} y1={0} y2={14} className="stroke-white" strokeWidth={1} />
      ))}
    </svg>
  );
}

const pct = (um: number) => `${sizePosition(um) * 100}%`;

/** Familiar particles on the same log size axis as the table's size column. */
function ParticleKey() {
  const markers = [
    { um: 1, label: "PM1" },
    { um: 2.5, label: "PM2.5" },
    { um: 10, label: "PM10" },
  ];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[minmax(6rem,9rem)_1fr] gap-x-3 text-sm">
      <div className="hidden sm:block" />
      {/* PM2.5 sits a line above its neighbours so the three labels never collide on narrow screens. */}
      <div className="relative h-8 text-xs text-slate-500">
        {markers.map((m, i) => (
          <span key={m.label} className={`absolute -translate-x-1/2 ${i === 1 ? "top-0" : "bottom-0"}`} style={{ left: pct(m.um) }}>
            {m.label}
          </span>
        ))}
      </div>
      {PARTICLES.map((p) => (
        <ParticleRow key={p.label} label={p.label}>
          <span
            className="absolute top-1 bottom-1 rounded bg-slate-600"
            style={{ left: pct(p.from), width: `calc(${pct(p.to)} - ${pct(p.from)})` }}
            title={`${p.from}–${p.to} µm`}
          />
        </ParticleRow>
      ))}
      <ParticleRow label="HEPA's worst case">
        <span
          className="absolute top-1 bottom-1 rounded bg-indigo-900"
          style={{ left: pct(MPPS_RANGE.from), width: `calc(${pct(MPPS_RANGE.to)} - ${pct(MPPS_RANGE.from)})` }}
        />
      </ParticleRow>
      <div className="hidden sm:block" />
      <div className="relative h-5 text-xs text-slate-500 border-t border-slate-300">
        {SIZE_AXIS.ticks.map((t, i) => (
          <span
            key={t}
            className="absolute top-0.5 whitespace-nowrap"
            style={{
              left: pct(t),
              transform: i === 0 ? "none" : i === SIZE_AXIS.ticks.length - 1 ? "translateX(-100%)" : "translateX(-50%)",
            }}
          >
            {i === SIZE_AXIS.ticks.length - 1 ? `${t} µm` : t}
          </span>
        ))}
      </div>
    </div>
  );
}

function ParticleRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <div className="pt-2 sm:py-1 text-slate-700">{label}</div>
      <div className="relative min-h-6">
        {SIZE_AXIS.ticks.slice(1, -1).map((t) => (
          <span key={t} className="absolute inset-y-0 border-l border-slate-200" style={{ left: pct(t) }} />
        ))}
        {[1, 2.5, 10].map((um) => (
          <span key={um} className="absolute inset-y-0 border-l border-dashed border-slate-400" style={{ left: pct(um) }} />
        ))}
        {children}
      </div>
    </>
  );
}
