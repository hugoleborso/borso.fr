import { describe, expect, it } from 'vitest';
import { readBandPagePart } from './band-page.core';

// @FollowsBlueprint test-pure-unit
describe('readBandPagePart', () => {
  it('opens the part the address names', () => {
    expect(readBandPagePart('links')).toBe('links');
    expect(readBandPagePart('menu')).toBe('menu');
  });

  it('opens the menu when the address names none, or an unknown one', () => {
    expect(readBandPagePart(null)).toBe('menu');
    expect(readBandPagePart('songs')).toBe('menu');
  });
});
