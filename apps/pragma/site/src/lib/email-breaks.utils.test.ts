import { describe, expect, it } from 'vitest';
import { allowEmailBreaks, splitEmailAtBreaks } from './email-breaks.utils';

const textsOf = (address: string): readonly string[] =>
  splitEmailAtBreaks(address).map((segment) => segment.text);

// @FollowsBlueprint test-pure-unit
describe('splitEmailAtBreaks', () => {
  it('breaks before the at sign, and after a dot, a hyphen or an underscore', () => {
    expect(textsOf('invite1.lefebvre-dupont_jr@example.com')).toEqual([
      'invite1.',
      'lefebvre-',
      'dupont_',
      'jr',
      '@example.',
      'com',
    ]);
  });

  it('says where each segment starts', () => {
    expect(splitEmailAtBreaks('a.b@c')).toEqual([
      { start: 0, text: 'a.' },
      { start: 2, text: 'b' },
      { start: 3, text: '@c' },
    ]);
  });

  it('keeps an address with nowhere to break in one segment, and an empty one in none', () => {
    expect(textsOf('hugo')).toEqual(['hugo']);
    expect(textsOf('')).toEqual([]);
  });

  it('marks the same breaks inside a sentence with characters that show nothing', () => {
    expect(allowEmailBreaks('a.b@c')).toBe('a.\u200Bb\u200B@c');
  });
});
