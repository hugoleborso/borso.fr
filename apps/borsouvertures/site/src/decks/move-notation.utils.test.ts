import { expect, it } from 'vitest';
import { formatLineName, formatNotation } from './move-notation.utils';

// @FollowsBlueprint test-pure-unit
it('writes a move with the piece letters of the language', () => {
  expect(formatNotation('3... Nc6', 'fr')).toBe('3... Cc6');
  expect(formatNotation('3... Nc6', 'en')).toBe('3... Nc6');
});

it('translates the name of a line that is its own moves, and leaves a real name alone', () => {
  expect(formatLineName('1. d4 d5 2. Nf3', 'fr')).toBe('1. d4 d5 2. Cf3');
  expect(formatLineName('1. d4 d5 2. Nf3', 'en')).toBe('1. d4 d5 2. Nf3');
  expect(formatLineName('Lasker Trap', 'fr')).toBe('Lasker Trap');
  expect(formatLineName('Spassky with 6. Ne7', 'fr')).toBe('Spassky with 6. Ne7');
});
