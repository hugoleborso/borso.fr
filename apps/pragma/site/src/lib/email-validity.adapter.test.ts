// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { readEmailRefusal } from './email-validity.adapter';

// @FollowsBlueprint test-pure-unit
describe('readEmailRefusal', () => {
  it('refuses what the browser refuses in an e-mail field, and nothing else', () => {
    expect(readEmailRefusal('booking')).not.toBe('');
    expect(readEmailRefusal('booking@venue.fr')).toBe('');
    expect(readEmailRefusal('')).toBe('');
  });
});
