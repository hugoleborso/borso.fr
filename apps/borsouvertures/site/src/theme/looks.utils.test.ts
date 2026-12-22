import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOOK_ID,
  getLook,
  isLookId,
  isStoredCoachCharacter,
  LOOKS,
  selectCoachCharacterId,
  selectStoredCoachCharacter,
} from './looks.utils';

const READABLE_CONTRAST = 4.5;
const STYLESHEET = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../styles/tokens.css'),
  'utf8',
);

type Palette = Partial<Record<string, string>> & { page?: string };

function readPalette(from: string): Palette {
  const block = STYLESHEET.slice(STYLESHEET.indexOf(from)).split('}')[0] ?? '';
  return Object.fromEntries(
    Array.from(block.matchAll(/--color-([\w-]+):\s*([^;]+);/g), (found) => [
      String(found[1]),
      String(found[2]),
    ]),
  );
}

function readDarkPalette(look: string): Palette {
  const block =
    STYLESHEET.split('prefers-color-scheme: dark')
      .find((part) => part.slice(0, part.indexOf('}')).includes(`[data-look='${look}']`))
      ?.split('}')[0] ?? '';
  return Object.fromEntries(
    Array.from(block.matchAll(/--color-([\w-]+):\s*([^;]+);/g), (found) => [
      String(found[1]),
      String(found[2]),
    ]),
  );
}

const VEILLEE = readPalette('@theme static');
const ARCADE = { ...VEILLEE, ...readPalette("[data-look='arcade']") };
const STICKERS = { ...VEILLEE, ...readPalette("[data-look='stickers']") };
const GRENADINE = { ...VEILLEE, ...readPalette("[data-look='grenadine']") };

const PALETTES: [string, Palette][] = [
  ['veillee', VEILLEE],
  ['arcade', ARCADE],
  ['stickers', STICKERS],
  ['stickers at night', { ...STICKERS, ...readDarkPalette('stickers') }],
  ['grenadine', GRENADINE],
  ['grenadine at night', { ...GRENADINE, ...readDarkPalette('grenadine') }],
];

function readLuminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const share = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function readContrast(first: string, second: string): number {
  const [low = 0, high = 0] = [readLuminance(first), readLuminance(second)].sort(
    (left, right) => left - right,
  );
  return (high + 0.05) / (low + 0.05);
}

function listPairs(palette: Palette): [string, string][] {
  const onPairs = Object.keys(palette)
    .filter((name) => name.startsWith('on-') && palette[name.slice(3)] !== undefined)
    .map((name): [string, string] => [name, name.slice(3)]);
  return [
    ...onPairs,
    ['ink', 'page'],
    ['ink', 'surface'],
    ['ink-muted', 'page'],
    ['on-sheet-muted', 'sheet'],
    ['on-card-muted', 'card'],
    ['on-tab-bar-muted', 'tab-bar'],
    ['on-verdict-row-wrong', 'verdict-row'],
    ['on-verdict-row-muted', 'verdict-row'],
  ];
}

function listUnreadablePairs(palette: Palette): string[] {
  return listPairs(palette)
    .filter(([text, ground]) => {
      const colours = [String(palette[text]), String(palette[ground])] as const;
      return (
        colours.every((colour) => colour.startsWith('#')) &&
        readContrast(...colours) < READABLE_CONTRAST
      );
    })
    .map(([text, ground]) => `${text} on ${ground}`);
}

// @FollowsBlueprint test-pure-unit
describe('the four looks', () => {
  it('offers the campfire first, which is the default', () => {
    expect(LOOKS.map((look) => look.id)).toEqual(['veillee', 'arcade', 'stickers', 'grenadine']);
    expect(DEFAULT_LOOK_ID).toBe('veillee');
  });

  it('names each look, says its idea and the schemes it has', () => {
    expect(LOOKS.map((look) => [look.nameKey, look.ideaKey, look.schemes])).toEqual([
      ['looks.name.veillee', 'looks.idea.veillee', 'dark'],
      ['looks.name.arcade', 'looks.idea.arcade', 'dark'],
      ['looks.name.stickers', 'looks.idea.stickers', 'light-and-dark'],
      ['looks.name.grenadine', 'looks.idea.grenadine', 'light-and-dark'],
    ]);
  });

  it('gives each look the pawn it was drawn with', () => {
    expect(LOOKS.map((look) => [look.characterId, look.pawnUrl])).toEqual([
      ['flame', '/pawns/veillee.svg'],
      ['fighter', '/pawns/arcade.svg'],
      ['crown', '/pawns/stickers.svg'],
      ['grenadine', '/pawns/grenadine.svg'],
    ]);
  });

  it('colours the bar of the phone like the page of the look', () => {
    expect(LOOKS.map((look) => [look.lightThemeColour, look.darkThemeColour])).toEqual([
      [VEILLEE.page, VEILLEE.page],
      [ARCADE.page, ARCADE.page],
      [STICKERS.page, readDarkPalette('stickers').page],
      [GRENADINE.page, readDarkPalette('grenadine').page],
    ]);
    expect(getLook('veillee').lightThemeColour).toBe('#123a30');
  });

  it.each(PALETTES)('keeps every text of %s readable on its ground', (_name, palette) => {
    expect(listPairs(palette).length).toBeGreaterThan(40);
    expect(listUnreadablePairs(palette)).toEqual([]);
  });
});

describe('what the device stored', () => {
  it('accepts the four looks and nothing else', () => {
    expect(LOOKS.every((look) => isLookId(look.id))).toBe(true);
    expect([isLookId('poster'), isLookId('toString'), isLookId(null)]).toEqual([
      false,
      false,
      false,
    ]);
    expect(isLookId(['arcade'])).toBe(false);
  });

  it('accepts the four pawns, or the pawn of the look', () => {
    expect(['look', 'flame', 'fighter', 'crown', 'grenadine'].every(isStoredCoachCharacter)).toBe(
      true,
    );
    expect([isStoredCoachCharacter('queen'), isStoredCoachCharacter(3)]).toEqual([false, false]);
    expect(isStoredCoachCharacter(['flame'])).toBe(false);
  });
});

describe('the coach the reader chose', () => {
  it('follows the look until the reader picks another pawn', () => {
    expect(selectCoachCharacterId('look', 'arcade')).toBe('fighter');
    expect(selectCoachCharacterId('look', 'stickers')).toBe('crown');
    expect(selectCoachCharacterId('crown', 'arcade')).toBe('crown');
  });

  it('goes back to following the look when the reader picks the pawn of the look', () => {
    expect(selectStoredCoachCharacter('fighter', 'arcade')).toBe('look');
    expect(selectStoredCoachCharacter('fighter', 'veillee')).toBe('fighter');
  });
});
