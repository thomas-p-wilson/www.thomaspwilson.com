// Reader for FTL: Faster Than Light's continue.sav (file format 11, used by Advanced Edition and later).
//
// Every value is a little-endian int32, every bool is an int32, and every string is an int32 byte length
// followed by UTF-8 bytes. Ship and crew names come before the resources we edit, so their offsets move
// from save to save and have to be found by walking the file. Field order follows Vhati's FTL Profile
// Editor (SavedGameParser.java).
//
// Editing only overwrites int32s in place, so everything we don't understand is kept byte for byte.

export const SUPPORTED_VERSION = 11;

export type FieldKey = "hull" | "fuel" | "drones" | "missiles" | "scrap" | "reactor";

export interface Field {
  key: FieldKey;
  label: string;
  hint?: string;
}

export const FIELDS: Field[] = [
  { key: "hull", label: "Hull" },
  { key: "fuel", label: "Fuel" },
  { key: "drones", label: "Drone parts" },
  { key: "missiles", label: "Missiles" },
  { key: "scrap", label: "Scrap" },
  { key: "reactor", label: "Reactor power" },
];

export const DIFFICULTIES = ["Easy", "Normal", "Hard"] as const;

export const INT32_MAX = 0x7fffffff;

export interface FtlSave {
  /** The file as loaded. Never modified; writeSave copies it. */
  bytes: Uint8Array;
  version: number;
  difficulty: (typeof DIFFICULTIES)[number];
  sector: number;
  shipName: string;
  shipBlueprint: string;
  crew: { name: string; race: string }[];
  offsets: Record<FieldKey, number>;
  values: Record<FieldKey, number>;
}

class SaveFormatError extends Error {}

class Reader {
  private view: DataView;
  private decoder = new TextDecoder("utf-8", { fatal: true });
  offset = 0;

  constructor(private bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  int(): number {
    if (this.offset + 4 > this.bytes.length) throw new SaveFormatError("The file ends too early to be an FTL save.");
    const value = this.view.getInt32(this.offset, true);
    this.offset += 4;
    return value;
  }

  bool(): boolean {
    return this.int() !== 0;
  }

  skipInts(count: number) {
    for (let i = 0; i < count; i++) this.int();
  }

  /** Count for a list; guards against reading a garbage number as millions of entries. */
  count(what: string, max = 1000): number {
    const n = this.int();
    if (n < 0 || n > max) throw new SaveFormatError(`This doesn't look like an FTL save (${what} count ${n}).`);
    return n;
  }

  string(): string {
    const length = this.count("string length", 4096);
    if (this.offset + length > this.bytes.length) throw new SaveFormatError("The file ends too early to be an FTL save.");
    let text: string;
    try {
      text = this.decoder.decode(this.bytes.subarray(this.offset, this.offset + length));
    } catch {
      throw new SaveFormatError("This doesn't look like an FTL save (a name isn't readable text).");
    }
    this.offset += length;
    return text;
  }
}

function skipCrewMember(r: Reader): { name: string; race: string } {
  const name = r.string();
  const race = r.string();
  r.skipInts(7); // enemyBoardingDrone, health, spriteX, spriteY, roomId, roomSquare, playerControlled
  r.skipInts(2); // cloneReady, deathOrder
  r.skipInts(r.count("sprite tint", 64));
  r.skipInts(3); // mindControlled, savedRoomSquare, savedRoomId
  r.skipInts(6); // pilot, engine, shield, weapon, repair, combat skill
  r.skipInts(1); // male
  r.skipInts(5); // repairs, combatKills, pilotedEvasions, jumpsSurvived, skillMasteriesEarned
  r.skipInts(6); // stunTicks, healthBoost, clonebayPriority, damageBoost, unknownLambda, universalDeathCount
  r.skipInts(12); // two mastery flags for each of the six skills
  r.skipInts(1); // unknownNu
  r.skipInts(7); // teleport animation: playing, looping, frame, progressTicks, scale, x, y
  r.skipInts(1); // unknownPhi
  if (race === "crystal") r.skipInts(3); // lockdownRechargeTicks, lockdownRechargeTicksGoal, unknownOmega
  return { name, race };
}

export function parseSave(buffer: ArrayBuffer | Uint8Array): FtlSave {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const r = new Reader(bytes);

  const version = r.int();
  if (version !== SUPPORTED_VERSION) {
    throw new SaveFormatError(
      version === 2 || version === 7 || version === 8 || version === 9
        ? `This save is from a version of FTL before Advanced Edition (format ${version}). Only format ${SUPPORTED_VERSION} saves are supported.`
        : "This doesn't look like an FTL continue.sav file."
    );
  }

  r.bool(); // randomNative
  r.bool(); // dlcEnabled (Advanced Edition content)
  const difficultyFlag = r.int();
  const difficulty = DIFFICULTIES[difficultyFlag];
  if (difficulty === undefined) throw new SaveFormatError("This doesn't look like an FTL save (unknown difficulty).");
  r.skipInts(4); // ships defeated, beacons explored, scrap collected, crew hired
  r.string(); // ship name (repeated in the ship block)
  r.string(); // ship blueprint (repeated in the ship block)
  const sector = r.int();
  r.int(); // unknown, always 0
  const stateVars = r.count("state variable", 10000);
  for (let i = 0; i < stateVars; i++) {
    r.string();
    r.int();
  }

  // Player ship.
  const shipBlueprint = r.string();
  const shipName = r.string();
  r.string(); // graphics base name
  const startingCrew = r.count("starting crew", 64);
  for (let i = 0; i < startingCrew; i++) {
    r.string(); // race
    r.string(); // name
  }
  r.skipInts(4); // hostile, jumpChargeTicks, jumping, jumpAnimTicks

  const offsets = {} as Record<FieldKey, number>;
  for (const key of ["hull", "fuel", "drones", "missiles", "scrap"] as const) {
    offsets[key] = r.offset;
    r.int();
  }

  const crewCount = r.count("crew", 64);
  const crew = [];
  for (let i = 0; i < crewCount; i++) crew.push(skipCrewMember(r));

  offsets.reactor = r.offset;
  r.int();

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const values = Object.fromEntries(
    (Object.keys(offsets) as FieldKey[]).map((key) => [key, view.getInt32(offsets[key], true)])
  ) as Record<FieldKey, number>;

  return { bytes, version, difficulty, sector, shipName, shipBlueprint, crew, offsets, values };
}

/** A copy of the loaded file with the given values written over the originals. */
export function writeSave(save: FtlSave, values: Record<FieldKey, number>): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(save.bytes);
  const view = new DataView(out.buffer);
  for (const key of Object.keys(save.offsets) as FieldKey[]) {
    const value = values[key];
    if (!Number.isInteger(value) || value < 0 || value > INT32_MAX) {
      throw new RangeError(`${key} must be a whole number from 0 to ${INT32_MAX}.`);
    }
    view.setInt32(save.offsets[key], value, true);
  }
  return out;
}

export function isSaveFormatError(e: unknown): e is Error {
  return e instanceof SaveFormatError;
}
