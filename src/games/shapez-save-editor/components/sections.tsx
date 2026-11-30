import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Json } from "../engine/codec";
import {
  getNumber,
  getPinnedShapes,
  getStoredShapes,
  getWaypoints,
  type NumberField,
  PINNED_PATH,
  type Path,
  STORED_SHAPES_PATH,
  storedShapesObject,
  WAYPOINTS_PATH,
  type Waypoint,
} from "../engine/save";
import { NumberInput, ShapeKeyInput } from "./inputs";

export interface SectionProps {
  save: Json;
  update: (path: Path, value: Json) => void;
}

function moved<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length) return items;
  const copy = items.slice();
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

function RowButtons({
  index,
  count,
  onMove,
  onRemove,
  removeLabel,
  canRemove = true,
}: {
  index: number;
  count: number;
  onMove?: (to: number) => void;
  onRemove: () => void;
  removeLabel: string;
  canRemove?: boolean;
}) {
  return (
    <div className="flex items-center gap-0.5 shrink-0">
      {onMove && (
        <>
          <Button variant="ghost" size="icon" className="h-8 w-8" disabled={index === 0} onClick={() => onMove(index - 1)} aria-label="Move up">
            <ArrowUp className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={index === count - 1}
            onClick={() => onMove(index + 1)}
            aria-label="Move down"
          >
            <ArrowDown className="w-4 h-4" />
          </Button>
        </>
      )}
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 text-slate-500 hover:text-red-600"
        disabled={!canRemove}
        onClick={onRemove}
        aria-label={removeLabel}
      >
        <Trash2 className="w-4 h-4" />
      </Button>
    </div>
  );
}

export function NumberFieldsCard({
  title,
  description,
  fields,
  save,
  update,
  columns = 2,
}: SectionProps & { title: string; description?: string; fields: NumberField[]; columns?: 2 | 3 | 4 }) {
  const grid = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[columns];
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className={`grid gap-4 ${grid}`}>
        {fields.map((field) => {
          const value = getNumber(save, field.path);
          return (
            <NumberInput
              key={field.path.join(".")}
              label={field.label}
              value={value}
              kind={field.kind}
              min={field.min}
              hint={value !== undefined && field.hint ? field.hint(value) : undefined}
              onCommit={(v) => update(field.path, v)}
            />
          );
        })}
      </CardContent>
    </Card>
  );
}

export function PinnedShapesCard({ save, update }: SectionProps) {
  const shapes = getPinnedShapes(save);
  const set = (next: string[]) => update(PINNED_PATH, next);
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Pinned shapes</CardTitle>
        <CardDescription>The shapes tracked on the left of the screen, in order.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {shapes.length === 0 && <p className="text-sm text-slate-500">No shapes pinned.</p>}
        {shapes.map((shape, i) => (
          <div key={i} className="flex items-start gap-2">
            <ShapeKeyInput
              className="flex-1"
              label={`Pinned shape ${i + 1}`}
              value={shape}
              onCommit={(key) => set(shapes.map((s, j) => (j === i ? key : s)))}
            />
            <RowButtons
              index={i}
              count={shapes.length}
              onMove={(to) => set(moved(shapes, i, to))}
              onRemove={() => set(shapes.filter((_, j) => j !== i))}
              removeLabel={`Unpin ${shape}`}
            />
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={() => set([...shapes, "CuCuCuCu"])}>
          <Plus className="w-4 h-4 mr-1" /> Pin a shape
        </Button>
      </CardContent>
    </Card>
  );
}

export function WaypointsCard({ save, update }: SectionProps) {
  const waypoints = getWaypoints(save);
  const set = (next: Waypoint[]) => update(WAYPOINTS_PATH, next as unknown as Json);
  const change = (i: number, patch: Partial<Waypoint>) =>
    set(waypoints.map((w, j) => (j === i ? { ...w, ...patch, center: { ...w.center, ...patch.center } } : w)));

  const add = () => {
    const x = getNumber(save, ["dump", "camera", "center", "x"]) ?? 0;
    const y = getNumber(save, ["dump", "camera", "center", "y"]) ?? 0;
    set([...waypoints, { label: `Marker ${waypoints.length}`, center: { x, y }, zoomLevel: 3, layer: "regular" }]);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Markers</CardTitle>
        <CardDescription>
          Map markers (waypoints). Positions are in world pixels; one tile is 32. The HUB marker is built in and can't be
          renamed or removed. New markers start at the saved camera position.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {waypoints.map((w, i) => (
          <div key={i} className="rounded-lg border border-slate-200 p-3">
            <div className="flex items-start gap-2">
              <div className="flex-1 grid gap-3 grid-cols-2 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor={`wp-label-${i}`} className="block text-xs font-medium text-slate-600 mb-1">
                    Name
                  </label>
                  {w.label === null ? (
                    <p id={`wp-label-${i}`} className="h-9 flex items-center text-sm font-medium text-slate-700">
                      HUB (built in)
                    </p>
                  ) : (
                    <Input
                      id={`wp-label-${i}`}
                      className="h-9 text-sm"
                      value={w.label}
                      onChange={(e) => change(i, { label: e.target.value })}
                    />
                  )}
                </div>
                <NumberInput label="X" kind="float" value={w.center.x} onCommit={(x) => change(i, { center: { ...w.center, x } })} />
                <NumberInput label="Y" kind="float" value={w.center.y} onCommit={(y) => change(i, { center: { ...w.center, y } })} />
                <NumberInput label="Zoom" kind="float" min={0} value={w.zoomLevel} onCommit={(zoomLevel) => change(i, { zoomLevel })} />
                <div>
                  <label htmlFor={`wp-layer-${i}`} className="block text-xs font-medium text-slate-600 mb-1">
                    Layer
                  </label>
                  <select
                    id={`wp-layer-${i}`}
                    className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                    value={w.layer}
                    onChange={(e) => change(i, { layer: e.target.value as Waypoint["layer"] })}
                  >
                    <option value="regular">Regular</option>
                    <option value="wires">Wires</option>
                  </select>
                </div>
              </div>
              <div className="pt-5">
                <RowButtons
                  index={i}
                  count={waypoints.length}
                  onMove={(to) => set(moved(waypoints, i, to))}
                  onRemove={() => set(waypoints.filter((_, j) => j !== i))}
                  removeLabel={`Remove marker ${w.label ?? "HUB"}`}
                  canRemove={w.label !== null}
                />
              </div>
            </div>
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={add}>
          <Plus className="w-4 h-4 mr-1" /> Add a marker
        </Button>
      </CardContent>
    </Card>
  );
}

const NEW_SHAPE_CANDIDATES = ["CuCuCuCu", "RuRuRuRu", "SuSuSuSu", "WuWuWuWu", "Cu------", "Ru------", "Su------", "Wu------"];

export function StoredShapesCard({ save, update }: SectionProps) {
  const entries = getStoredShapes(save);
  const [filter, setFilter] = useState("");
  const set = (next: [string, number][]) => update(STORED_SHAPES_PATH, storedShapesObject(next));
  const keys = useMemo(() => new Set(entries.map(([k]) => k)), [entries]);

  const needle = filter.trim().toLowerCase();
  const visible = entries
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => needle === "" || entry[0].toLowerCase().includes(needle));

  // New rows go on top with a basic shape that isn't listed yet; edit the key from there.
  const newKey = NEW_SHAPE_CANDIDATES.find((k) => !keys.has(k));
  const addShape = () => {
    if (!newKey) return;
    set([[newKey, 0], ...entries]);
    setFilter("");
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Delivered shapes</CardTitle>
        <CardDescription>
          How many of each shape the HUB holds. Upgrades are paid for from these counts.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            aria-label="Filter shapes"
            placeholder="Filter by shape key…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="h-9 max-w-xs font-mono text-sm"
          />
          <Button variant="outline" size="sm" onClick={addShape} disabled={!newKey}>
            <Plus className="w-4 h-4 mr-1" /> Add a shape
          </Button>
          <span className="text-xs text-slate-500 ml-auto">
            {entries.length} shape{entries.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="divide-y divide-slate-100">
          {visible.map(({ entry: [key, count], index }) => (
            <div key={index} className="flex items-start gap-2 py-2">
              <ShapeKeyInput
                className="flex-1"
                label={`Shape ${index + 1}`}
                value={key}
                validate={(k) => (k !== key && keys.has(k) ? "That shape is already listed." : null)}
                onCommit={(k) => set(entries.map((e, j) => (j === index ? [k, e[1]] : e)))}
              />
              <NumberInput
                className="w-36"
                label={`Count of ${key}`}
                hideLabel
                kind="int"
                min={0}
                value={count}
                onCommit={(c) => set(entries.map((e, j) => (j === index ? [e[0], c] : e)))}
              />
              <RowButtons
                index={index}
                count={entries.length}
                onRemove={() => set(entries.filter((_, j) => j !== index))}
                removeLabel={`Remove ${key}`}
              />
            </div>
          ))}
          {visible.length === 0 && <p className="py-2 text-sm text-slate-500">No shapes match.</p>}
        </div>
      </CardContent>
    </Card>
  );
}
