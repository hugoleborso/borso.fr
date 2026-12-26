import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE_FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PIXELS_PER_REM = 16;
const PIXELS_PER_STEP = 4;
const PHONE_IN_SAFARI = 540;
const PHONE = 667;
const PHONE_WIDTH = 375;
const SMALLEST_PHONE_WIDTH = 320;
const PHONE_SIDEWAYS = 375;
const SITE_NAME_WIDTH_PER_PIXEL = 326 / 56;
const SIGNATURE_HEIGHT = 40;
const SMALLEST_TEXT = 11;
const MONTH_COUNT = 12;
const MONTH_CARD = 47;
const MONTH_AROUND_THE_LISTS = 193;
const TWO_WRITTEN_CHALLENGES = 208;

const STYLESHEET = readSource('src/styles/tokens.css');
const SOURCE_MODULES = import.meta.glob(['../../**/*.{ts,tsx}', '!../../**/*.test.{ts,tsx}']);
const PAGE_FILES = [
  '../../index.html',
  '../../12-travaux/index.html',
  '../../art/mondrian/index.html',
  '../../family/les-filles.html',
  '../../family/mom.html',
];
const SOURCES = [...PAGE_FILES, ...Object.keys(SOURCE_MODULES)].map((file) => {
  const path = relative(SITE_FOLDER, resolve(import.meta.dirname, file));
  return { path, content: readSource(path) };
});

function readSource(path: string): string {
  return readFileSync(resolve(SITE_FOLDER, path), 'utf8');
}

function readNumber(content: string, pattern: RegExp): number {
  const found = pattern.exec(content)?.[1];
  if (found === undefined) throw new Error(`nothing matches ${String(pattern)}`);
  return Number(found);
}

function listMatches(pattern: RegExp): { path: string; value: string }[] {
  return SOURCES.flatMap(({ path, content }) =>
    Array.from(content.matchAll(pattern), (found) => ({ path, value: String(found[1]) })),
  );
}

// @FollowsBlueprint test-pure-unit
describe('the pages of the smallest phone in Safari', () => {
  it.each([
    ['the pages built with the tokens', STYLESHEET],
    ['the page for Maman', readSource('family/mom.html')],
  ])('tightens %s there, and leaves the same phone without bars alone', (_page, styles) => {
    const limit = PIXELS_PER_REM * readNumber(styles, /@media \(max-height: ([\d.]+)rem\)/);
    expect(limit).toBeGreaterThanOrEqual(PHONE_IN_SAFARI);
    expect(limit).toBeLessThan(PHONE);
  });

  it('shows two written challenges whole under the twelve months', () => {
    const strip = readSource('src/components/organisms/MonthFilmstrip.tsx');
    const rows = MONTH_COUNT / readNumber(strip, /shorter:grid-cols-(\d+)/);
    const gap = PIXELS_PER_STEP * readNumber(strip, / gap-(\d+)/);
    const months = rows * MONTH_CARD + (rows - 1) * gap;
    expect(MONTH_AROUND_THE_LISTS + months + TWO_WRITTEN_CHALLENGES).toBeLessThanOrEqual(
      PHONE_IN_SAFARI,
    );
  });

  it('gives the painting of Mondrian the height left by its texts and its button', () => {
    const stage = readSource('src/components/organisms/CompositionStage.tsx');
    expect(stage).toMatch(/const STAGE_CLASS_NAME =\s*'[^']*shorter:h-svh/);
    expect(stage).toMatch(
      /const FRAME_WRAP_CLASS_NAME =\s*'[^']*shorter:min-h-0[^']*shorter:flex-1/,
    );
  });

  it('takes its room from spacing and titles, never from what is read or done', () => {
    expect(
      listMatches(/\bshorter:(hidden|sr-only|truncate|line-clamp-[\w-]+|overflow-[\w-]+)/g),
    ).toEqual([]);
  });

  it('writes no text under eleven pixels', () => {
    const texts = listMatches(/\btext-\[([\d.]+)px\]/g);
    expect(texts.length).toBeGreaterThan(0);
    expect(texts.filter(({ value }) => Number(value) < SMALLEST_TEXT)).toEqual([]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('the pages of a phone held sideways and of the smallest phone', () => {
  it.each([
    ['the month of the twelve labours', 'src/12-travaux/App.tsx', / h-svh min-h-(\d+) /],
    [
      'the stage of Mondrian',
      'src/components/organisms/CompositionStage.tsx',
      /shorter:h-svh max-atelier-desk:shorter:min-h-(\d+) /,
    ],
  ])('lets %s scroll once it is squeezed, and never on a phone upright', (_page, path, floor) => {
    const least = PIXELS_PER_STEP * readNumber(readSource(path), floor);
    expect(least).toBeGreaterThan(PHONE_SIDEWAYS);
    expect(least).toBeLessThanOrEqual(PHONE_IN_SAFARI);
  });

  it('scrolls the settings of Mondrian that are taller than the phone', () => {
    expect(readSource('src/components/organisms/StudioRail.tsx')).toMatch(
      /const RAIL_CLASS_NAME =[^;]*max-atelier-desk:max-h-svh max-atelier-desk:overflow-y-auto/,
    );
  });

  it('writes the months in six columns only where their names fit', () => {
    const strip = readSource('src/components/organisms/MonthFilmstrip.tsx');
    const width = PIXELS_PER_REM * readNumber(strip, /min-\[([\d.]+)rem\]:\S*:grid-cols-6/);
    expect(width).toBeGreaterThan(SMALLEST_PHONE_WIDTH);
    expect(width).toBeLessThanOrEqual(PHONE_WIDTH);
  });

  it('writes the name of the site inside the smallest phone, and as large as before above it', () => {
    const share = readNumber(readSource('index.html'), /clamp\(min\(56px,([\d.]+)vw\)/) / 100;
    expect(share * SITE_NAME_WIDTH_PER_PIXEL).toBeLessThanOrEqual(1);
    expect(share * PHONE_WIDTH).toBeGreaterThanOrEqual(56);
  });

  it('writes the signature of the page for the girls under their photo, not over it', () => {
    const page = readSource('family/les-filles.html');
    expect(page).toMatch(/\.hidden-message \{[^}]*position: absolute;/);
    expect(readNumber(page, /body \{[^}]*padding-bottom: (\d+)px;/)).toBeGreaterThanOrEqual(
      SIGNATURE_HEIGHT,
    );
  });
});
