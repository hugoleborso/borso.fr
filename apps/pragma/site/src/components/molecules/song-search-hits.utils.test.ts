import { describe, expect, it } from 'vitest';
import { isHitHeld, isServiceTitleShown } from './song-search-hits.utils';

// @FollowsBlueprint test-pure-unit
describe('isServiceTitleShown', () => {
  it('titles the hits of the music service, and says when it is out of reach', () => {
    expect(isServiceTitleShown(1, false)).toBe(true);
    expect(isServiceTitleShown(0, true)).toBe(true);
    expect(isServiceTitleShown(0, false)).toBe(false);
  });
});

describe('isHitHeld', () => {
  it('holds the track being created and leaves the others free', () => {
    const waits = { isDisabled: false, songsBeingCreated: ['3135556'] };
    expect([isHitHeld(waits, '3135556'), isHitHeld(waits, '916424')]).toEqual([true, false]);
  });

  it('holds every track while the picks are being added', () => {
    expect(isHitHeld({ isDisabled: true, songsBeingCreated: [] }, '916424')).toBe(true);
  });
});
