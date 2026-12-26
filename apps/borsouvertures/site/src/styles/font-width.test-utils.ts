import { readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';

const HEADER_BYTES = 48;
const TABLE_COUNT_OFFSET = 12;
const COMPRESSED_SIZE_OFFSET = 20;
const CUSTOM_TAG = 63;
const TAG_BYTES = 4;
const LAST_TAG_KEPT = 'hmtx';
const TAG_BY_INDEX = ['cmap', 'head', 'hhea', LAST_TAG_KEPT];
const GLYPH_TABLE_INDEXES = new Set([10, 11]);
const UNTRANSFORMED_GLYPHS = 3;
const SEGMENT_FORMAT = 4;

function readTables(font: Buffer): Map<string, Buffer> {
  let cursor = HEADER_BYTES;
  const readNumber = (): number => {
    let value = 0;
    let byte: number;
    do {
      byte = font.readUInt8(cursor++);
      value = value * 128 + (byte % 128);
    } while (byte >= 128);
    return value;
  };
  const storedTables = Array.from({ length: font.readUInt16BE(TABLE_COUNT_OFFSET) }, () => {
    const flags = font.readUInt8(cursor++);
    const index = flags % 64;
    const version = Math.floor(flags / 64);
    if (index === CUSTOM_TAG) cursor += TAG_BYTES;
    const size = readNumber();
    const isGlyphTable = GLYPH_TABLE_INDEXES.has(index);
    const isTransformed = isGlyphTable ? version !== UNTRANSFORMED_GLYPHS : version !== 0;
    const tag = TAG_BY_INDEX[index] ?? '';
    if (tag === LAST_TAG_KEPT && isTransformed) throw new Error('the glyph widths are packed');
    return { tag, size: isTransformed ? readNumber() : size };
  });
  const tableBytes = brotliDecompressSync(
    font.subarray(cursor, cursor + font.readUInt32BE(COMPRESSED_SIZE_OFFSET)),
  );
  let start = 0;
  return new Map(
    storedTables.map(({ tag, size }) => {
      const table = tableBytes.subarray(start, start + size);
      start += size;
      return [tag, table];
    }),
  );
}

function getSegments(cmap: Buffer): Buffer {
  const offsets = Array.from({ length: cmap.readUInt16BE(2) }, (_, index) =>
    cmap.readUInt32BE(8 + index * 8),
  );
  const offset = offsets.find((start) => cmap.readUInt16BE(start) === SEGMENT_FORMAT);
  if (offset === undefined) throw new Error('the font maps no character by segment');
  return cmap.subarray(offset);
}

function getGlyph(segments: Buffer, character: string): number {
  const code = character.charCodeAt(0);
  const span = segments.readUInt16BE(6);
  for (let at = 0; at < span; at += 2) {
    if (code > segments.readUInt16BE(14 + at)) continue;
    const start = segments.readUInt16BE(16 + span + at);
    if (code < start) break;
    const delta = segments.readUInt16BE(16 + 2 * span + at);
    const rangeAt = 16 + 3 * span + at;
    const range = segments.readUInt16BE(rangeAt);
    if (range === 0) return (code + delta) % 65_536;
    return (segments.readUInt16BE(rangeAt + range + 2 * (code - start)) + delta) % 65_536;
  }
  throw new Error(`the font does not draw ${character}`);
}

export function buildTextMeasure(fontPath: string, pixels: number): (text: string) => number {
  const tables = readTables(readFileSync(fontPath));
  const readTable = (tag: string): Buffer => tables.get(tag) ?? Buffer.alloc(0);
  const segments = getSegments(readTable('cmap'));
  const unitsPerEm = readTable('head').readUInt16BE(18);
  const widthCount = readTable('hhea').readUInt16BE(34);
  const measureCharacter = (character: string): number =>
    readTable('hmtx').readUInt16BE(4 * Math.min(getGlyph(segments, character), widthCount - 1));
  return (text) =>
    (pixels * Array.from(text).reduce((sum, character) => sum + measureCharacter(character), 0)) /
    unitsPerEm;
}
