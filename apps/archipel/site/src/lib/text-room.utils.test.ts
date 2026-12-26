import { describe, expect, it } from 'vitest';
import { countWrappedLines, estimateTextEms } from './text-room.utils';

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
    ['fills a line to its end', 'MM', 2, 1],
    ['counts the space between two words', 'M M', 1.99, 2],
    ['keeps two words that fit on one line to its end', 'M M', 2, 1],
    ['moves a word that does not fit to the next line', 'M MM M', 3.4, 2],
    ['cuts a word wider than a line, from a line of its own', 'M MMMMM', 2, 4],
    ['cuts it from its first letter, not from the space before it', 'M MMMM', 2, 3],
    ['goes on after the end of a cut word', 'MMM M', 2.4, 2],
    ['breaks after a hyphen, and leaves the rest of that line empty', 'M-MM', 2.5, 2],
    ['breaks after a question mark too', 'M?MM', 2.6, 2],
    ['keeps on one line two parts a hyphen joins', 'M-M', 2.45, 1],
  ])('%s', (_rule, text, roomEms, lines) => {
    expect(countWrappedLines(text, roomEms)).toBe(lines);
  });
});
