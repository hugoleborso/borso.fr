import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SOURCE_FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PIXELS_PER_REM = 16;
const PIXELS_PER_STEP = 4;
const PHONE_IN_SAFARI = 540;
const PHONE = 667;
const SMALLEST_TAP_TARGET = 44;
const SMALLEST_TEXT = 11;
const TAB_BAR_TOP = 484;
const TIGHTEST_LIST_TOP = 332;

const STYLESHEET = readSource('styles/tokens.css');
const SOURCE_MODULES = import.meta.glob(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}']);
const SOURCES = Object.keys(SOURCE_MODULES).map((file) => {
  const path = relative(SOURCE_FOLDER, resolve(import.meta.dirname, file));
  return { path, content: readSource(path) };
});

function readSource(path: string): string {
  return readFileSync(resolve(SOURCE_FOLDER, path), 'utf8');
}

function readNumber(content: string, pattern: RegExp): number {
  const found = pattern.exec(content)?.[1];
  if (found === undefined) throw new Error(`nothing matches ${String(pattern)}`);
  return Number(found);
}

function readVariantLimit(variant: string): number {
  return (
    PIXELS_PER_REM *
    readNumber(
      STYLESHEET,
      new RegExp(`@custom-variant ${variant} \\{\\s*@media \\(max-height: ([\\d.]+)rem\\)`),
    )
  );
}

function listMatches(pattern: RegExp): { path: string; value: string }[] {
  return SOURCES.flatMap(({ path, content }) =>
    Array.from(content.matchAll(pattern), (found) => ({ path, value: String(found[1]) })),
  );
}

// @FollowsBlueprint test-pure-unit
describe('the screens of the smallest phone in Safari', () => {
  it('tightens them there, and leaves the same phone without bars alone', () => {
    expect(readVariantLimit('shorter')).toBeGreaterThanOrEqual(PHONE_IN_SAFARI);
    expect(readVariantLimit('shorter')).toBeLessThan(PHONE);
  });

  it('lets the tighter value win over the one of a short screen', () => {
    expect(STYLESHEET.indexOf('@custom-variant shorter ')).toBeGreaterThan(
      STYLESHEET.indexOf('@custom-variant short '),
    );
  });

  it('never pulls what follows a banner up under it', () => {
    expect(listMatches(/\bshorter:(\[&>[^\]]+\]:-m[ty]-[\d.]+)/g)).toEqual([]);
  });

  it('shows two whole games under the tallest header, each easy to tap', () => {
    const row =
      PIXELS_PER_REM *
      readNumber(
        readSource('components/molecules/GameList.tsx'),
        /shorter:\[--game-row-height:([\d.]+)rem\]/,
      );
    expect(row).toBeGreaterThanOrEqual(SMALLEST_TAP_TARGET);
    expect(TIGHTEST_LIST_TOP + 2 * row).toBeLessThanOrEqual(TAB_BAR_TOP);
  });

  it('takes its room from spacing and pictures, never from what is read or done', () => {
    expect(
      listMatches(/\bshorter:(hidden|sr-only|truncate|line-clamp-[\w-]+|overflow-[\w-]+)/g),
    ).toEqual([]);
  });

  it('keeps each floor it sets as tall as a finger', () => {
    const floors = listMatches(/\bshorter:min-h-([\d.]+)/g);
    expect(floors.length).toBeGreaterThan(0);
    expect(
      floors.filter(({ value }) => Number(value) * PIXELS_PER_STEP < SMALLEST_TAP_TARGET),
    ).toEqual([]);
  });

  it('writes no text under eleven pixels', () => {
    const named = Array.from(STYLESHEET.matchAll(/--text-([\w-]+): ([\d.]+)rem;/g), (found) => ({
      path: `--text-${String(found[1])}`,
      pixels: Number(found[2]) * PIXELS_PER_REM,
    }));
    const inline = listMatches(/\btext-\[([\d.]+)px\]/g).map(({ path, value }) => ({
      path,
      pixels: Number(value),
    }));
    expect(named.length).toBeGreaterThan(0);
    expect([...named, ...inline].filter(({ pixels }) => pixels < SMALLEST_TEXT)).toEqual([]);
  });
});
