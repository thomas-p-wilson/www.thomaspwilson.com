// The editable parts of a decoded shapez save, and pure helpers for reading
// and changing them. Edits copy only the objects along the changed path, so a
// large save's entity data is shared between versions rather than cloned.

import { parseShapeKey } from "@/games/shapez-speedrun/engine/shapeKey";
import type { Json } from "./codec";

export type Path = readonly (string | number)[];
type JsonObject = { [key: string]: Json };

export type NumberKind = "int" | "float";

export interface NumberField {
  label: string;
  path: Path;
  kind: NumberKind;
  min?: number;
  /** Shown under the input; given the current value. */
  hint?: (value: number) => string;
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}h ${m}m ${sec}s` : `${m}m ${sec}s`;
}

export const GENERAL_FIELDS: NumberField[] = [
  { label: "Level", path: ["dump", "hubGoals", "level"], kind: "int", min: 1 },
  { label: "Map seed", path: ["dump", "map", "seed"], kind: "int" },
  {
    label: "In-game time (seconds)",
    path: ["dump", "time", "timeSeconds"],
    kind: "float",
    min: 0,
    hint: formatDuration,
  },
  {
    label: "Real time played (seconds)",
    path: ["dump", "time", "realtimeSeconds"],
    kind: "float",
    min: 0,
    hint: formatDuration,
  },
];

export const CAMERA_FIELDS: NumberField[] = [
  { label: "Zoom", path: ["dump", "camera", "zoomLevel"], kind: "float", min: 0 },
  { label: "Centre X", path: ["dump", "camera", "center", "x"], kind: "float" },
  { label: "Centre Y", path: ["dump", "camera", "center", "y"], kind: "float" },
];

export const UPGRADE_FIELDS: NumberField[] = [
  { label: "Belts, distributors & tunnels", path: ["dump", "hubGoals", "upgradeLevels", "belt"], kind: "int", min: 0 },
  { label: "Extractors", path: ["dump", "hubGoals", "upgradeLevels", "miner"], kind: "int", min: 0 },
  {
    label: "Cutters, rotators & stackers",
    path: ["dump", "hubGoals", "upgradeLevels", "processors"],
    kind: "int",
    min: 0,
  },
  { label: "Mixers & painters", path: ["dump", "hubGoals", "upgradeLevels", "painting"], kind: "int", min: 0 },
];

export const PINNED_PATH: Path = ["dump", "pinnedShapes", "shapes"];
export const WAYPOINTS_PATH: Path = ["dump", "waypoints", "waypoints"];
export const STORED_SHAPES_PATH: Path = ["dump", "hubGoals", "storedShapes"];

export interface Waypoint {
  /** `null` marks the game's built-in HUB waypoint. */
  label: string | null;
  center: { x: number; y: number };
  zoomLevel: number;
  layer: "regular" | "wires";
}

// --- Path access ---

function isObject(value: Json | undefined): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function getAt(root: Json, path: Path): Json | undefined {
  let node: Json | undefined = root;
  for (const key of path) {
    if (Array.isArray(node) && typeof key === "number") node = node[key];
    else if (isObject(node) && typeof key === "string") node = node[key];
    else return undefined;
  }
  return node;
}

/** Returns a copy of `root` with `value` at `path`, creating missing objects on the way. */
export function setAt(root: Json, path: Path, value: Json): Json {
  if (path.length === 0) return value;
  const [key, ...rest] = path;
  if (Array.isArray(root) && typeof key === "number") {
    const copy = root.slice();
    copy[key] = setAt(root[key] ?? null, rest, value);
    return copy;
  }
  const base = isObject(root) ? root : {};
  const child = base[String(key)];
  return { ...base, [String(key)]: setAt(child === undefined ? null : child, rest, value) };
}

// --- Typed reads ---

export function getNumber(save: Json, path: Path): number | undefined {
  const value = getAt(save, path);
  return typeof value === "number" ? value : undefined;
}

export function getPinnedShapes(save: Json): string[] {
  const value = getAt(save, PINNED_PATH);
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

export function getStoredShapes(save: Json): [string, number][] {
  const value = getAt(save, STORED_SHAPES_PATH);
  if (!isObject(value)) return [];
  return Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === "number");
}

export function getWaypoints(save: Json): Waypoint[] {
  const value = getAt(save, WAYPOINTS_PATH);
  return Array.isArray(value) ? (value as unknown as Waypoint[]) : [];
}

/** Rebuilds the stored-shapes object from entries, keeping their order. */
export function storedShapesObject(entries: [string, number][]): JsonObject {
  return Object.fromEntries(entries);
}

// --- Validation ---

/** Throws with a readable message unless `save` has the shape of a shapez 1 savegame. */
export function assertLooksLikeSave(save: Json): void {
  if (!isObject(save) || !isObject(save.dump)) {
    throw new Error("This file decoded, but it isn't a savegame. (Settings and the save list use the same format.)");
  }
  if (!isObject(save.dump.hubGoals)) {
    throw new Error("This savegame has no hub data. Puzzle-mode saves aren't supported.");
  }
}

export type ParseResult = { ok: true; value: number } | { ok: false; error: string };

export function parseNumber(text: string, kind: NumberKind, min?: number): ParseResult {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: false, error: "Enter a number." };
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return { ok: false, error: "Not a number." };
  if (kind === "int" && !Number.isInteger(value)) return { ok: false, error: "Must be a whole number." };
  if (min !== undefined && value < min) return { ok: false, error: `Must be at least ${min}.` };
  return { ok: true, value };
}

export function shapeKeyError(key: string): string | null {
  try {
    parseShapeKey(key.trim());
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Not a valid shape key.";
  }
}
