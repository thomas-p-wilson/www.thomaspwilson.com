import { describe, expect, it } from "vitest";
import { compressToEncodedURIComponent } from "lz-string";
import { crc32, decodeSave, encodeSave, type Json, packObject, unpackObject } from "./codec";
import { assertLooksLikeSave, getAt, getStoredShapes, parseNumber, setAt, shapeKeyError } from "./save";

const SAMPLE: Json = {
  version: 1010,
  dump: {
    camera: { zoomLevel: 1.5, center: { x: 10.25, y: -3 } },
    time: { timeSeconds: 1500.83, realtimeSeconds: 9076.7 },
    map: { seed: 75377 },
    hubGoals: {
      level: 13,
      storedShapes: { CuCuCuCu: 1624, "RuRu----": 1209 },
      upgradeLevels: { belt: 3, miner: 2, processors: 2, painting: 1 },
    },
    pinnedShapes: { shapes: ["CuCuCuCu", "RuRu----"] },
    waypoints: { waypoints: [{ label: null, center: { x: 0, y: 0 }, zoomLevel: 3, layer: "regular" }] },
    entities: [{ uid: 1, components: { StaticMapEntity: { code: 1, origin: { x: 0, y: 0 } } } }],
  },
  stats: {},
  lastUpdate: 1764500000000,
  mods: [],
};

describe("crc32", () => {
  it("matches the standard check value", () => {
    expect(crc32("123456789")).toBe(0xcbf43926);
  });

  it("hashes UTF-8 bytes, as zlib does", () => {
    expect(crc32("é")).toBe(0x0e048d3e);
  });
});

describe("packObject / unpackObject", () => {
  it("round-trips nested data", () => {
    expect(unpackObject(packObject(SAMPLE))).toEqual(SAMPLE);
  });

  it("stores each key and string value once", () => {
    const packed = packObject(SAMPLE);
    expect(new Set(packed.keys).size).toBe(packed.keys.length);
    expect(packed.values.filter((v) => v === "CuCuCuCu")).toHaveLength(1);
  });

  it("encodes indexes past the first character in base-N, least significant first", () => {
    const many = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`k${i}`, i]));
    expect(unpackObject(packObject(many))).toEqual(many);
  });
});

describe("encodeSave / decodeSave", () => {
  it("round-trips a save and writes a CRC-32 checksum", async () => {
    const text = encodeSave(SAMPLE);
    expect(text.startsWith("\u0001")).toBe(true);
    expect(await decodeSave(text)).toEqual(SAMPLE);
    expect(encodeSave(await decodeSave(text))).toBe(text);
  });

  it("still reads saves from builds that used a SHA-1 checksum", async () => {
    const json = JSON.stringify(packObject(SAMPLE));
    const salt = "Ec'])@^+*9zMevK3uMV4432x9%iK'=";
    const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(json + salt));
    const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    const text = `\u0001${compressToEncodedURIComponent(sha + json)}`;
    expect(await decodeSave(text)).toEqual(SAMPLE);
  });

  it("rejects a save whose contents were changed without updating the checksum", async () => {
    const json = JSON.stringify(packObject(SAMPLE)).replace("75377", "12345");
    const text = `\u0001${compressToEncodedURIComponent(`crc32${"-".repeat(27)}00000000${json}`)}`;
    await expect(decodeSave(text)).rejects.toThrow(/checksum/);
  });

  it("rejects text that isn't a save", async () => {
    await expect(decodeSave("\u0001not a save")).rejects.toThrow();
    await expect(decodeSave("hello")).rejects.toThrow(/too short/);
  });
});

describe("save helpers", () => {
  it("sets a value without touching unrelated branches", () => {
    const next = setAt(SAMPLE, ["dump", "hubGoals", "level"], 20);
    expect(getAt(next, ["dump", "hubGoals", "level"])).toBe(20);
    expect(getAt(SAMPLE, ["dump", "hubGoals", "level"])).toBe(13);
    expect(getAt(next, ["dump", "entities"])).toBe(getAt(SAMPLE, ["dump", "entities"]));
  });

  it("sets array items by index and creates missing objects", () => {
    const next = setAt(SAMPLE, ["dump", "pinnedShapes", "shapes", 1], "SuSuSuSu");
    expect(getAt(next, ["dump", "pinnedShapes", "shapes"])).toEqual(["CuCuCuCu", "SuSuSuSu"]);
    expect(getAt(setAt({}, ["a", "b"], 1), ["a", "b"])).toBe(1);
  });

  it("lists stored shapes in save order", () => {
    expect(getStoredShapes(SAMPLE)).toEqual([
      ["CuCuCuCu", 1624],
      ["RuRu----", 1209],
    ]);
  });

  it("validates numbers", () => {
    expect(parseNumber("12", "int")).toEqual({ ok: true, value: 12 });
    expect(parseNumber("1.5", "int").ok).toBe(false);
    expect(parseNumber("-1", "int", 0).ok).toBe(false);
    expect(parseNumber("", "float").ok).toBe(false);
    expect(parseNumber("abc", "float").ok).toBe(false);
    expect(parseNumber(" 2.5 ", "float")).toEqual({ ok: true, value: 2.5 });
  });

  it("validates shape keys", () => {
    expect(shapeKeyError("CbCbCbRb:CwCwCwCw")).toBeNull();
    expect(shapeKeyError("CuCu")).not.toBeNull();
    expect(shapeKeyError("XxCuCuCu")).not.toBeNull();
  });

  it("recognises savegames and rejects other files in the saves folder", () => {
    expect(() => assertLooksLikeSave(SAMPLE)).not.toThrow();
    expect(() => assertLooksLikeSave({ settings: {} })).toThrow(/isn't a savegame/);
  });
});
