import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSave, writeSave } from "./save";

const SAMPLE = new Uint8Array(readFileSync(new URL("./fixtures/continue-v11.sav", import.meta.url)));

function lengthPrefixed(text: string): Uint8Array {
  const body = new TextEncoder().encode(text);
  const out = new Uint8Array(4 + body.length);
  new DataView(out.buffer).setInt32(0, body.length, true);
  out.set(body, 4);
  return out;
}

/** Replace `remove` bytes at `at` with `insert`. */
function splice(bytes: Uint8Array, at: number, remove: number, insert: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length - remove + insert.length);
  out.set(bytes.subarray(0, at));
  out.set(insert, at);
  out.set(bytes.subarray(at + remove), at + insert.length);
  return out;
}

describe("parseSave", () => {
  it("reads the sample save", () => {
    const save = parseSave(SAMPLE);
    expect(save.version).toBe(11);
    expect(save.difficulty).toBe("Easy");
    expect(save.sector).toBe(1);
    expect(save.shipName).toBe("The Kestrel");
    expect(save.shipBlueprint).toBe("PLAYER_SHIP_HARD");
    expect(save.crew.map((c) => c.name)).toEqual(["Alex Rigopulos", "Lisandra", "Noemi"]);
    expect(save.values).toEqual({ hull: 30, fuel: 16, drones: 2, missiles: 8, scrap: 64255, reactor: 36 });
    expect(save.offsets.hull).toBe(0xd3);
    expect(save.offsets.reactor).toBe(0x3b5);
  });

  it("finds the fields when a longer ship name moves them", () => {
    // The ship name appears twice: in the header at 0x20 and in the ship block at 0x63.
    const longer = "The Kestrel Mk II";
    let bytes = splice(SAMPLE, 0x63, 4 + 11, lengthPrefixed(longer));
    bytes = splice(bytes, 0x20, 4 + 11, lengthPrefixed(longer));
    const save = parseSave(bytes);
    expect(save.shipName).toBe(longer);
    expect(save.offsets.hull).toBe(0xd3 + 12);
    expect(save.values).toEqual(parseSave(SAMPLE).values);
  });

  it("skips the extra fields a crystal crew member has", () => {
    // Make the third crew member (race string at 0x2d4) crystal and give them the three extra ints.
    let bytes = splice(SAMPLE, 0x3b5, 0, new Uint8Array(12));
    bytes = splice(bytes, 0x2d4, 4 + 5, lengthPrefixed("crystal"));
    const save = parseSave(bytes);
    expect(save.crew[2]).toEqual({ name: "Noemi", race: "crystal" });
    expect(save.values.reactor).toBe(36);
  });

  it("rejects saves from before Advanced Edition", () => {
    const old = SAMPLE.slice();
    new DataView(old.buffer).setInt32(0, 9, true);
    expect(() => parseSave(old)).toThrow(/before Advanced Edition/);
  });

  it("rejects files that aren't FTL saves", () => {
    expect(() => parseSave(new TextEncoder().encode("not a save at all"))).toThrow(/FTL/);
    expect(() => parseSave(SAMPLE.subarray(0, 0x100))).toThrow(/ends too early/);
  });
});

describe("writeSave", () => {
  it("leaves an unedited save byte-for-byte identical", () => {
    const save = parseSave(SAMPLE);
    expect(writeSave(save, save.values)).toEqual(SAMPLE);
  });

  it("writes little-endian values and touches nothing else", () => {
    const save = parseSave(SAMPLE);
    const out = writeSave(save, { ...save.values, scrap: 9999, reactor: 25 });
    const reread = parseSave(out);
    expect(reread.values).toEqual({ ...save.values, scrap: 9999, reactor: 25 });

    const changed = [...out.keys()].filter((i) => out[i] !== SAMPLE[i]);
    const fieldBytes = (offset: number) => [offset, offset + 1, offset + 2, offset + 3];
    for (const i of changed) {
      expect([...fieldBytes(save.offsets.scrap), ...fieldBytes(save.offsets.reactor)]).toContain(i);
    }
    expect(SAMPLE[save.offsets.scrap]).toBe(0xff); // the original is untouched
  });

  it("refuses values the game can't store", () => {
    const save = parseSave(SAMPLE);
    expect(() => writeSave(save, { ...save.values, fuel: -1 })).toThrow(RangeError);
    expect(() => writeSave(save, { ...save.values, fuel: 1.5 })).toThrow(RangeError);
    expect(() => writeSave(save, { ...save.values, fuel: 2 ** 31 })).toThrow(RangeError);
  });
});
