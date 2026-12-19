import { useMemo, useState, type ChangeEvent } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  cToF, fToC, ftToM, qualityColour, snowQuality, THRESHOLDS, wetBulbC, type SnowQuality,
} from "@/lib/snowmaking";

type Unit = "C" | "F";
type Mode = "plain" | "inp";

const RH_COLUMNS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
// Dry-bulb rows, warmest first, in the displayed unit.
const ROWS: Record<Unit, number[]> = {
  C: Array.from({ length: 21 }, (_, i) => 5 - i), // 5 … −15 °C
  F: Array.from({ length: 21 }, (_, i) => 42 - i * 2), // 42 … 2 °F
};

const TOGGLE_ON = "data-[state=on]:bg-blue-600 data-[state=on]:text-white data-[state=on]:border-blue-600";

const QUALITY_LABEL: Record<SnowQuality, string> = {
  good: "Good",
  marginal: "Marginal",
  impossible: "Impossible",
};

export default function SnowmakingWetBulb() {
  const [unit, setUnit] = useState<Unit>("F");
  const [mode, setMode] = useState<Mode>("plain");
  const [elevation, setElevation] = useState("0");
  const [spotTemp, setSpotTemp] = useState("28");
  const [spotRh, setSpotRh] = useState("50");

  const thresholds = THRESHOLDS[mode];
  const toDisplay = (c: number) => (unit === "C" ? c : cToF(c));
  const elevationM = (() => {
    const v = parseFloat(elevation);
    if (Number.isNaN(v)) return 0;
    return unit === "C" ? v : ftToM(v);
  })();

  const switchUnit = (next: Unit) => {
    if (!next || next === unit) return;
    // Carry the spot inputs across so they describe the same conditions.
    const t = parseFloat(spotTemp);
    if (!Number.isNaN(t)) setSpotTemp(String(Math.round(next === "C" ? fToC(t) * 10 : cToF(t) * 10) / 10));
    const e = parseFloat(elevation);
    if (!Number.isNaN(e)) setElevation(String(Math.round(next === "C" ? ftToM(e) : e / 0.3048)));
    setUnit(next);
  };

  const grid = useMemo(
    () => ROWS[unit].map((dry) => RH_COLUMNS.map((rh) => wetBulbC(unit === "C" ? dry : fToC(dry), rh, elevationM))),
    [unit, elevationM],
  );

  const spot = useMemo(() => {
    const t = parseFloat(spotTemp);
    const rh = parseFloat(spotRh);
    if (Number.isNaN(t) || Number.isNaN(rh) || rh < 0 || rh > 100) return null;
    const wb = wetBulbC(unit === "C" ? t : fToC(t), rh, elevationM);
    return { wb, quality: snowQuality(wb, thresholds) };
  }, [spotTemp, spotRh, unit, elevationM, thresholds]);

  // Where the spot reading sits on the grid, in fractional row/column units,
  // so the marker lands between cells rather than snapping to the nearest one.
  // Readings beyond the chart are pinned to its edge and flagged.
  const marker = useMemo(() => {
    const t = parseFloat(spotTemp);
    const rh = parseFloat(spotRh);
    if (!spot || Number.isNaN(t) || Number.isNaN(rh)) return null;
    const rows = ROWS[unit];
    const step = rows[0] - rows[1];
    const rowPos = (rows[0] - t) / step;
    const colPos = (rh - RH_COLUMNS[0]) / (RH_COLUMNS[1] - RH_COLUMNS[0]);
    const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);
    const row = clamp(rowPos, rows.length - 1);
    const col = clamp(colPos, RH_COLUMNS.length - 1);
    const r = Math.round(row);
    const c = Math.round(col);
    return { r, c, dy: row - r, dx: col - c, offChart: row !== rowPos || col !== colPos };
  }, [spot, spotTemp, spotRh, unit]);

  // °C needs a decimal to be useful at snowmaking resolution; °F reads fine whole.
  const cellDigits = unit === "C" ? 1 : 0;
  const num = (c: number, digits = cellDigits) => {
    const text = toDisplay(c).toFixed(digits);
    return /^-0(\.0+)?$/.test(text) ? text.slice(1) : text;
  };
  const fmt = (c: number, digits = cellDigits) => `${num(c, digits)}°${unit}`;

  return (
    <div className="bg-gradient-to-b from-slate-50 to-white py-12">
      <div className="max-w-5xl mx-auto px-6">
        <div className="mb-8">
          <Link to="/projects/calculators" className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" />
            Back to Calculators
          </Link>
        </div>
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-light text-slate-900 mb-4">Snowmaking Wet-Bulb Chart</h1>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto">
            Wet-bulb temperature, not air temperature, decides whether a snow gun can make snow. Find the wet-bulb for any
            temperature and humidity, and see how an ice-nucleating protein widens the window.
          </p>
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.2 }} className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Settings</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label>Temperature unit</Label>
                <ToggleGroup type="single" variant="outline" value={unit} onValueChange={(v) => switchUnit(v as Unit)} className="justify-start">
                  <ToggleGroupItem className={TOGGLE_ON} value="F" aria-label="Fahrenheit">°F</ToggleGroupItem>
                  <ToggleGroupItem className={TOGGLE_ON} value="C" aria-label="Celsius">°C</ToggleGroupItem>
                </ToggleGroup>
              </div>
              <div className="space-y-2">
                <Label>Ice-nucleating protein</Label>
                <ToggleGroup type="single" variant="outline" value={mode} onValueChange={(v) => v && setMode(v as Mode)} className="justify-start">
                  <ToggleGroupItem className={TOGGLE_ON} value="plain">Without</ToggleGroupItem>
                  <ToggleGroupItem className={TOGGLE_ON} value="inp">With</ToggleGroupItem>
                </ToggleGroup>
              </div>
              <div className="space-y-2">
                <Label htmlFor="elevation">Elevation ({unit === "C" ? "m" : "ft"})</Label>
                <Input id="elevation" type="number" step="100" value={elevation} onChange={(e: ChangeEvent<HTMLInputElement>) => setElevation(e.target.value)} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Spot check</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
              <div className="space-y-2">
                <Label htmlFor="spotTemp">Air temperature (°{unit})</Label>
                <Input id="spotTemp" type="number" step="0.5" value={spotTemp} onChange={(e: ChangeEvent<HTMLInputElement>) => setSpotTemp(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="spotRh">Relative humidity (%)</Label>
                <Input id="spotRh" type="number" min="0" max="100" step="1" value={spotRh} onChange={(e: ChangeEvent<HTMLInputElement>) => setSpotRh(e.target.value)} />
              </div>
              <div
                className="rounded-xl px-4 py-3 text-center text-slate-900"
                style={{ backgroundColor: spot ? qualityColour(spot.wb, thresholds) : undefined }}
              >
                {spot ? (
                  <>
                    <div className="text-2xl font-bold">{fmt(spot.wb, 1)}</div>
                    <div className="text-sm font-medium">wet-bulb · {QUALITY_LABEL[spot.quality]}</div>
                  </>
                ) : (
                  <div className="text-slate-500">Enter a temperature and 0–100 % humidity</div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Wet-bulb temperature (°{unit}) {mode === "inp" ? "with" : "without"} ice-nucleating protein</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-4 text-sm text-slate-700">
                <LegendSwatch colour={qualityColour(-50, thresholds)} label={`Good: ≤ ${fmt(thresholds.goodMaxC)}`} />
                <LegendSwatch
                  colour={qualityColour((thresholds.goodMaxC + thresholds.marginalMaxC) / 2, thresholds)}
                  label={`Marginal: ${fmt(thresholds.goodMaxC)} to ${fmt(thresholds.marginalMaxC)}`}
                />
                <LegendSwatch colour={qualityColour(50, thresholds)} label={`Impossible: > ${fmt(thresholds.marginalMaxC)}`} />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-0.5 text-sm tabular-nums">
                  <thead>
                    <tr>
                      <th className="px-2 py-1 text-left text-slate-500 font-medium whitespace-nowrap">Air °{unit} \ RH</th>
                      {RH_COLUMNS.map((rh) => (
                        <th key={rh} className="px-2 py-1 text-slate-500 font-medium">{rh}%</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ROWS[unit].map((dry, r) => (
                      <tr key={dry}>
                        <th className="px-2 py-1 text-left font-medium text-slate-700">{dry}°</th>
                        {grid[r].map((wb, c) => (
                          <td
                            key={RH_COLUMNS[c]}
                            className={`px-2 py-1 text-center text-slate-900 rounded${marker?.r === r && marker.c === c ? " relative" : ""}`}
                            style={{ backgroundColor: qualityColour(wb, thresholds) }}
                            title={`${dry}°${unit}, ${RH_COLUMNS[c]}% RH → ${fmt(wb, 1)} wet-bulb (${QUALITY_LABEL[snowQuality(wb, thresholds)]})`}
                          >
                            {num(wb)}
                            {marker?.r === r && marker.c === c && (
                              <SpotMarker dx={marker.dx} dy={marker.dy} />
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {marker && (
                <p className="text-sm text-slate-500">
                  <span className="inline-block align-middle mr-1.5 w-3.5 h-3.5 rounded-full border-2 border-slate-900" />
                  Your spot-check reading
                  {marker.offChart && " is beyond the chart's range, so the marker is pinned to the nearest edge"}.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>How to read it</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-slate-600">
              <p>
                Snow guns cool water droplets by evaporation as well as by contact with cold air, so dry air makes snow at
                temperatures above freezing. The wet-bulb temperature captures both effects in one number.
              </p>
              <p>
                Without additives, snowmaking generally starts around 27–28 °F (−2.5 °C) wet-bulb and is efficient below about
                20 °F (−6.5 °C). An ice-nucleating protein (such as the Pseudomonas syringae protein sold as Snomax) gives
                droplets a template to freeze on, so they freeze a few degrees warmer. Here that raises the limits to about
                30 °F (−1 °C) and 24 °F (−4.5 °C). These cut-offs are rules of thumb. Gun type, water temperature and air
                pressure all move them.
              </p>
              <p>
                Values come from the psychrometric equation with station pressure from the standard atmosphere at your
                elevation. Humidity is taken relative to water, as weather stations report it.
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

function LegendSwatch({ colour, label }: { colour: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="inline-block w-4 h-4 rounded" style={{ backgroundColor: colour }} />
      {label}
    </span>
  );
}

/**
 * Hollow target drawn over the grid at the spot-check reading, offset by a
 * fraction of a cell. The centre stays clear so the cell's value is readable.
 */
function SpotMarker({ dx, dy }: { dx: number; dy: number }) {
  const tick = "absolute bg-slate-900";
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute z-10 w-8 h-8 -translate-x-1/2 -translate-y-1/2"
      style={{ left: `calc(50% + ${dx * 100}%)`, top: `calc(50% + ${dy * 100}%)` }}
    >
      <span className="absolute inset-0 rounded-full border-2 border-slate-900 shadow-[0_0_0_1.5px_rgba(255,255,255,0.9),inset_0_0_0_1.5px_rgba(255,255,255,0.9)]" />
      <span className={`${tick} left-1/2 -top-1.5 w-0.5 h-2 -translate-x-1/2`} />
      <span className={`${tick} left-1/2 -bottom-1.5 w-0.5 h-2 -translate-x-1/2`} />
      <span className={`${tick} top-1/2 -left-1.5 h-0.5 w-2 -translate-y-1/2`} />
      <span className={`${tick} top-1/2 -right-1.5 h-0.5 w-2 -translate-y-1/2`} />
    </span>
  );
}
