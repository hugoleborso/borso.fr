import { describe, expect, it } from 'vitest';
import { countWrappedLines, estimateLongestPartEms, estimateTextEms } from './text-room.utils';

const LETTERS = Array.from({ length: 95 }, (_, index) => String.fromCodePoint(32 + index));

// @FollowsBlueprint test-pure-unit
describe('estimateTextEms', () => {
  it.each([
    ['fraunces', 0.35, " !',.:;[ijl|"],
    ['fraunces', 0.45, '"()-I]ft{}'],
    ['fraunces', 0.5, '/1\\^_rsz'],
    ['fraunces', 0.55, '7<>?Jce'],
    ['fraunces', 0.6, '+35=agovxy'],
    ['fraunces', 0.65, '$*24689FLSZbdhknpqu~'],
    ['fraunces', 0.7, '#0EPTY'],
    ['fraunces', 0.75, 'ABCVX'],
    ['fraunces', 0.8, '%&DGKNOQRU'],
    ['fraunces', 0.9, 'Hw'],
    ['fraunces', 1, '@Mm'],
    ['fraunces', 1.15, 'W`'],
    ['figtree', 0.25, 'ijl'],
    ['figtree', 0.3, " !',.:;I"],
    ['figtree', 0.35, '\\`ft|'],
    ['figtree', 0.4, '()/[]r{}'],
    ['figtree', 0.5, '"^_'],
    ['figtree', 0.55, '?ksx'],
    ['figtree', 0.6, 'FJLacehnouvyz'],
    ['figtree', 0.65, '#$&*+-0123456789<=>EPRSTZbdgpq~'],
    ['figtree', 0.7, 'BKXY'],
    ['figtree', 0.75, 'ACDGHUV'],
    ['figtree', 0.8, 'NOQ'],
    ['figtree', 0.85, 'w'],
    ['figtree', 0.9, 'm'],
    ['figtree', 0.95, 'M'],
    ['figtree', 1, '%@'],
    ['figtree', 1.05, 'W'],
  ] as const)('counts, in %s, %s em for each of %s', (face, ems, letters) => {
    expect(LETTERS.filter((letter) => estimateTextEms(letter, face) === ems).join('')).toBe(
      letters,
    );
  });

  it('adds the letters, counts an accented one as its bare letter and an unknown one as the widest', () => {
    expect(estimateTextEms('Été', 'fraunces')).toBeCloseTo(0.7 + 0.45 + 0.55);
    expect(estimateTextEms('漢字', 'figtree')).toBeCloseTo(2.3);
    expect(estimateTextEms('’', 'fraunces')).toBe(0.35);
  });
});

describe('estimateLongestPartEms', () => {
  it('measures the longest part a line break cannot cut, a hyphen ending one', () => {
    expect(estimateLongestPartEms('a mm-m a', 'figtree')).toBeCloseTo(0.9 * 2 + 0.65);
    expect(estimateLongestPartEms('mmm  a', 'figtree')).toBeCloseTo(2.7);
    expect(estimateLongestPartEms('', 'figtree')).toBe(0);
  });
});

describe('countWrappedLines', () => {
  it.each([
    ['fills a line to its end', 'MM', 2, 1],
    ['counts the space between two words', 'M M', 2.34, 2],
    ['keeps two words that fit on one line to its end', 'M M', 2.35, 1],
    ['moves a word that does not fit to the next line', 'M MM M', 3.4, 2],
    ['cuts a word wider than a line, from a line of its own', 'M MMMMM', 2, 4],
    ['cuts it from its first letter, not from the space before it', 'M MMMM', 2, 3],
    ['goes on after the end of a cut word', 'MMM M', 2.4, 2],
    ['breaks after a hyphen, and leaves the rest of that line empty', 'M-MM', 2.5, 2],
    ['breaks after a question mark too', 'M?MM', 2.6, 2],
    ['keeps on one line two parts a hyphen joins', 'M-M', 2.45, 1],
  ])('%s', (_rule, text, roomEms, lines) => {
    expect(countWrappedLines(text, 'fraunces', roomEms)).toBe(lines);
  });
});
