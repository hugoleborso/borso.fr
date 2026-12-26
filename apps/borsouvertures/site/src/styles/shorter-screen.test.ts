import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SOURCE_FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PIXELS_PER_REM = 16;
const PIXELS_PER_STEP = 4;
const PHONE_IN_SAFARI = 540;
const PHONE = 667;
const PHONE_WIDTH = 375;
const SMALLEST_PHONE_WIDTH = 320;
const SMALLEST_TAP_TARGET = 44;
const SMALLEST_TEXT = 11;
const TAB_BAR_TOP = 484;
const TIGHTEST_LIST_TOP = 332;
const COACH_AROUND_THE_SCENE = 356;
const COACH_SHEET_GAPS = 2;

const STYLESHEET = readSource('styles/tokens.css');
const SOURCES = readdirSync(SOURCE_FOLDER, { recursive: true, encoding: 'utf8' })
  .filter((path) => /\.tsx?$/.test(path) && !path.includes('.test.'))
  .map((path) => ({ path, content: readSource(path) }));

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

  it('holds Coach whole above the tab bar', () => {
    const scene = readSource('components/molecules/CoachScene.tsx');
    const readSteps = (utility: string) =>
      PIXELS_PER_STEP * readNumber(scene, new RegExp(` shorter:${utility}-([\\d.]+)`));
    const sceneHeight =
      readSteps('min-h') +
      readNumber(scene, /relative flex flex-col px-4 .* shorter:pt-([\d.]+)/) * PIXELS_PER_STEP +
      readNumber(scene, /relative flex flex-col px-4 .* shorter:pb-([\d.]+)/) * PIXELS_PER_STEP +
      COACH_SHEET_GAPS * readSteps('gap');
    expect(COACH_AROUND_THE_SCENE + sceneHeight).toBeLessThanOrEqual(PHONE_IN_SAFARI);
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

// @FollowsBlueprint test-pure-unit
describe('the screens of a phone held sideways and of the smallest phone', () => {
  it('puts the coach beside the points of a reached goal, so that they fit above the button', () => {
    const goal = readSource('components/molecules/TrainingGoalReached.tsx');
    expect(goal).toMatch(/shorter:landscape:grid-cols-\[auto_auto\]/);
    expect(goal).toMatch(/<div className=\{FIGURES_CLASS\}>/);
    expect(goal).toMatch(/shorter:w-\d+ shorter:landscape:row-span-3/);
  });

  it('gives each tab the width of its own word there, and equal tabs from 375 px on', () => {
    const limit =
      PIXELS_PER_REM *
      readNumber(
        readSource('components/atoms/SectionTabs.tsx'),
        /min-w-0 max-\[([\d.]+)rem\]:min-w-min/,
      );
    expect(limit).toBeGreaterThan(SMALLEST_PHONE_WIDTH);
    expect(limit).toBeLessThanOrEqual(PHONE_WIDTH);
  });

  it('writes the search of the openings beside the time control only where it is read whole', () => {
    const limit =
      PIXELS_PER_REM *
      readNumber(
        readSource('components/organisms/ProgressOpenings.tsx'),
        /shorter:min-\[([\d.]+)rem\]:flex-row/,
      );
    expect(limit).toBeGreaterThan(SMALLEST_PHONE_WIDTH);
    expect(limit).toBeLessThanOrEqual(PHONE_WIDTH);
  });
});
