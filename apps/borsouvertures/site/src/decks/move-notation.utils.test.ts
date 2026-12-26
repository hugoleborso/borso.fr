import { expect, it } from 'vitest';
import { formatLineName, formatNotation } from './move-notation.utils';

// @FollowsBlueprint test-pure-unit
it('writes a move with the piece letters of the language', () => {
  expect(formatNotation('3... Nc6', 'fr')).toBe('3... Cc6');
  expect(formatNotation('3... Nc6', 'en')).toBe('3... Nc6');
});

it('translates the moves inside the name of a line, and leaves its words alone', () => {
  expect(formatLineName('1. d4 d5 2. Nf3', 'fr')).toBe('1. d4 d5 2. Cf3');
  expect(formatLineName('1. d4 d5 2. Nf3', 'en')).toBe('1. d4 d5 2. Nf3');
  expect(formatLineName('Lasker Trap', 'fr')).toBe('Lasker Trap');
  expect(formatLineName('Spassky with 6. Ne7', 'fr')).toBe('Spassky with 6. Ce7');
  expect(formatLineName('Spassky with 6. Ne7', 'en')).toBe('Spassky with 6. Ne7');
});

it.each([
  ['Bb5 Variation', 'Fb5 Variation'],
  ['Queen to g4 with Kf8', 'Queen to g4 with Rf8'],
  ['Main line with 5...e6 and ...Nge7', 'Main line with 5...e6 and ...Cge7'],
  ['Anti-Qxd4 Move Order', 'Anti-Dxd4 Move Order'],
  ['1. R1e2+ Nb1xd2 2. exd8=Q# b1=N', '1. T1e2+ Cb1xd2 2. exd8=D# b1=C'],
  ['Nimzo-Indian, King, Queen, Rook, Bishop, Knight', null],
  ['ABe4, 1Nf3, Nf33, Ne4x, e8=Queen, Ne9, Ni4, De4=Q', null],
])('writes the name %s in French', (name, expected) => {
  expect(formatLineName(name, 'fr')).toBe(expected ?? name);
});
