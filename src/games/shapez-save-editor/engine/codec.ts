// Reads and writes shapez.io (shapez 1) save files.
//
// A `.bin` save is:
//   "\x01" + lz-string compressToEncodedURIComponent(checksum + json)
// where `json` is the save object with every key and string value moved into
// lookup tables ({ keys, values, data }) and replaced by a short base-N index,
// and `checksum` is 40 characters long. Current builds write
// "crc32" padded with "-" to 32 characters, then the CRC-32 (8 hex digits) of
// json + salt. Older builds wrote the SHA-1 (40 hex digits) of json + salt;
// that form is still accepted when reading.

import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";

const COMPRESSION_PREFIX = "\u0001";
const SALT = "Ec'])@^+*9zMevK3uMV4432x9%iK'=";
const CRC_PREFIX = "crc32".padEnd(32, "-");
const CHECKSUM_LENGTH = 40;
const CHARMAP =
  "!#%&'()*+,-./:;<=>?@[]^_`{|}~¥¦§¨©ª«¬­®¯°±²³´µ¶·¸¹º»¼½¾¿ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿABCDEFGHIJKLMNOPQRSTUVWXYZ";

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export class SaveFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SaveFormatError";
  }
}

// --- CRC-32 over the UTF-8 bytes of a string (same result as zlib's crc32) ---

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(str: string): number {
  const bytes = new TextEncoder().encode(str);
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function crcChecksum(json: string): string {
  return CRC_PREFIX + crc32(json + SALT).toString(16).padStart(8, "0");
}

async function sha1Hex(str: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(str));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// --- Key/value table compression ---

function compressInt(i: number): string {
  let n = i + 1;
  let result = "";
  do {
    result += CHARMAP[n % CHARMAP.length];
    n = Math.floor(n / CHARMAP.length);
  } while (n > 0);
  return result;
}

function decompressInt(s: string): number {
  let result = 0;
  for (let i = s.length - 1; i >= 0; --i) {
    const digit = CHARMAP.indexOf(s.charAt(i));
    if (digit < 0) throw new SaveFormatError(`Bad table index "${s}"`);
    result = result * CHARMAP.length + digit;
  }
  return result - 1;
}

class Table {
  readonly items: string[] = [];
  private readonly index = new Map<string, number>();
  ref(item: string): string {
    let i = this.index.get(item);
    if (i === undefined) {
      i = this.items.push(item) - 1;
      this.index.set(item, i);
    }
    return compressInt(i);
  }
}

function packValue(value: Json, keys: Table, values: Table): Json {
  if (Array.isArray(value)) return value.map((v) => packValue(v, keys, values));
  if (value !== null && typeof value === "object") {
    const out: { [key: string]: Json } = {};
    for (const [k, v] of Object.entries(value)) out[keys.ref(k)] = packValue(v, keys, values);
    return out;
  }
  if (typeof value === "string") return values.ref(value);
  return value;
}

function unpackValue(value: Json, keys: string[], values: string[]): Json {
  if (Array.isArray(value)) return value.map((v) => unpackValue(v, keys, values));
  if (value !== null && typeof value === "object") {
    const out: { [key: string]: Json } = {};
    for (const [k, v] of Object.entries(value)) {
      const key = keys[decompressInt(k)];
      if (key === undefined) throw new SaveFormatError(`Missing key for index "${k}"`);
      out[key] = unpackValue(v, keys, values);
    }
    return out;
  }
  if (typeof value === "string") {
    const str = values[decompressInt(value)];
    if (str === undefined) throw new SaveFormatError(`Missing value for index "${value}"`);
    return str;
  }
  return value;
}

export function packObject(obj: Json): { keys: string[]; values: string[]; data: Json } {
  const keys = new Table();
  const values = new Table();
  const data = packValue(obj, keys, values);
  return { keys: keys.items, values: values.items, data };
}

export function unpackObject(obj: Json): Json {
  if (obj !== null && typeof obj === "object" && !Array.isArray(obj)) {
    const { keys, values, data } = obj;
    if (Array.isArray(keys) && Array.isArray(values) && data !== undefined) {
      return unpackValue(data, keys as string[], values as string[]);
    }
  }
  return obj;
}

// --- Whole-file encode/decode ---

/** Decodes the text of a `.bin` save. Rejects saves whose checksum does not match. */
export async function decodeSave(text: string): Promise<Json> {
  const isCompressed = text.startsWith(COMPRESSION_PREFIX);
  const decompressed = isCompressed ? decompressFromEncodedURIComponent(text.slice(COMPRESSION_PREFIX.length)) : text;
  if (!decompressed) throw new SaveFormatError("This doesn't look like a shapez save: it didn't decompress.");
  if (decompressed.length < CHECKSUM_LENGTH) throw new SaveFormatError("The save is too short to be valid.");

  const checksum = decompressed.slice(0, CHECKSUM_LENGTH);
  const json = decompressed.slice(CHECKSUM_LENGTH);
  const expected = checksum.startsWith(CRC_PREFIX) ? crcChecksum(json) : await sha1Hex(json + SALT);
  if (checksum !== expected) throw new SaveFormatError("The save's checksum doesn't match, so it may be damaged.");

  let parsed: Json;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new SaveFormatError("The save's contents aren't valid JSON.");
  }
  return unpackObject(parsed);
}

/** Encodes a save object as the text of a `.bin` save, with a CRC-32 checksum. */
export function encodeSave(save: Json): string {
  const json = JSON.stringify(packObject(save));
  return COMPRESSION_PREFIX + compressToEncodedURIComponent(crcChecksum(json) + json);
}
