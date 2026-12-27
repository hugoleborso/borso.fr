import { describe, expect, it } from 'vitest';
import {
  countWrappedLines,
  estimateTextEms,
  fitFontInTwoLines,
  measureTwoLineEms,
} from './text-room.utils';

const LETTERS = Array.from({ length: 95 }, (_, index) => String.fromCodePoint(32 + index));

// @FollowsBlueprint test-pure-unit
describe('estimateTextEms', () => {
  it.each([
    [0.2, ' '],
    [0.25, "'"],
    [0.3, ',.:;|'],
    [0.35, '!Ij'],
    [0.4, '-fil'],
    [0.45, '"()1J[]rt'],
    [0.5, '*/?\\_csz{}'],
    [0.55, '$2357LZ'],
    [0.6, '#+689<=>CEFSTY^`evx~'],
    [0.65, '4PXkou'],
    [0.7, '0GRVabdhnpqy'],
    [0.75, '&ABDKg'],
    [0.8, 'HNOQU'],
    [0.9, '%@Mw'],
    [1, 'W'],
    [1.05, 'm'],
  ] as const)('counts %s em for each of %s', (ems, letters) => {
    expect(LETTERS.filter((letter) => estimateTextEms(letter) === ems).join('')).toBe(letters);
  });

  it('adds the letters, counts an accented one as its bare letter and an unknown one as the widest', () => {
    expect(estimateTextEms('Été')).toBeCloseTo(0.6 + 0.45 + 0.6);
    expect(estimateTextEms('漢字')).toBeCloseTo(2.5);
    expect(estimateTextEms('’')).toBe(0.3);
  });
});

describe('countWrappedLines', () => {
  it.each([
    ['fills a line to its end', 'WW', 2, 1],
    ['counts the space between two words', 'W W', 2.15, 2],
    ['keeps two words that fit on one line to its end', 'W W', 2.2, 1],
    ['moves a word that does not fit to the next line', 'W WW W', 3.4, 2],
    ['cuts a word wider than a line, from a line of its own', 'W WWWWW', 2, 4],
    ['cuts it from its first letter, not from the space before it', 'W WWWW', 2, 3],
    ['goes on after the end of a cut word', 'WWW W', 2.4, 2],
    ['breaks after a hyphen, and leaves the rest of that line empty', 'W-WW', 2.5, 2],
    ['breaks after a question mark too', 'W?WW', 2.6, 2],
    ['keeps on one line two parts a hyphen joins', 'W-W', 2.45, 1],
  ])('%s', (_rule, text, roomEms, lines) => {
    expect(countWrappedLines(text, roomEms)).toBe(lines);
  });
});

describe('measureTwoLineEms', () => {
  it.each([
    ['keeps one word whole', 'WW', 2],
    ['puts two words on two lines, without the space between them', 'WWW WW', 3],
    ['balances three words over the two lines', 'W WW WWW', 3.25],
    ['breaks after a hyphen, which stays on the first line', 'WW-W', 2.45],
  ])('%s', (_rule, name, ems) => {
    expect(measureTwoLineEms(name)).toBeCloseTo(ems);
  });

  it.each([
    [0.25, " ',.`il"],
    [0.3, ':;Ij|'],
    [0.35, '![]'],
    [0.4, '"()frt{}'],
    [0.45, '-/1\\_'],
    [0.5, '*sz'],
    [0.55, '2357?FJLacekvx'],
    [0.6, '$689EPT^bdghnopquy'],
    [0.65, '#&+4<=>BKRSYZ~'],
    [0.7, '0ADX'],
    [0.75, 'CGHUV'],
    [0.8, 'NOQ'],
    [0.85, '%w'],
    [0.9, 'Mm'],
    [1, '@W'],
  ] as const)('counts %s em for each of %s in a name', (ems, letters) => {
    const shown = LETTERS.filter((letter) => {
      const width = measureTwoLineEms(`${letter}W`) - 1;
      return letter === ' ' ? ems === 0.25 : Math.abs(width - ems) < 0.01;
    });
    expect(shown.filter((letter) => letter !== '-' && letter !== '?').join('')).toBe(
      letters.replace(/[-?]/, ''),
    );
  });
});

function readShares(name: string): readonly number[] {
  const font = fitFontInTwoLines(name, '17px');
  expect(font).toMatch(/^max\(min\([\d.]+cqw, 17px\), min\([\d.]+cqw, 12px\)\)$/);
  return Array.from(font.matchAll(/([\d.]+)cqw/g), ([, share]) => 100 / Number(share));
}

describe('fitFontInTwoLines', () => {
  it.each([
    ['cuts one word in two halves', 'WWWWWWWW', 8, 4],
    ['leaves the odd letter on one line', 'WWWWW', 5, 3],
    ['makes room for a second line wider than the first', 'WWWWWWWWi', 8.25, 4.25],
    ['cuts a long word before a short one, which stays with its end', 'WWWWWW W', 6, 4],
    ['cuts a word that then grows by more than a quarter', 'WWWWWi WW', 5.25, 4],
  ])('%s', (_rule, name, wholeEms, brokenEms) => {
    const [whole, broken] = readShares(name);
    expect(whole).toBeCloseTo(wholeEms, 3);
    expect(broken).toBeCloseTo(brokenEms, 3);
  });

  it.each([
    ['two words that cutting would not enlarge', 'WWW WWW', 3],
    ['three words of which a middle one would spill on a third line', 'W WWW WW', 4.25],
    ['one letter on its line', 'W', 1],
    ['a word that a cut would enlarge by a quarter alone', 'WWWWW WWW', 5],
    ['a name cut after its hyphen, never before', 'Maximilienne-Alexandrine', 6.65],
  ])('keeps whole %s', (_rule, name, wholeEms) => {
    const [, share] = /^min\(([\d.]+)cqw, 17px\)$/.exec(fitFontInTwoLines(name, '17px')) ?? [];
    expect(100 / Number(share)).toBeCloseTo(wholeEms, 3);
  });
});
