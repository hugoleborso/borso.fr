import { describe, expect, it } from 'vitest';
import { isRefusalView, openRefusal } from './feed-page.core';

// @FollowsBlueprint test-pure-unit
describe('openRefusal', () => {
  it('names a success of the feed, in the view that asks for a reason', () => {
    const place = openRefusal('s1');
    expect(place).toEqual({ screen: 'feed', view: 'refus', taskId: null, successId: 's1' });
    expect(isRefusalView(place.view)).toBe(true);
  });

  it('asks for no reason when a photo is only opened', () => {
    expect(isRefusalView(null)).toBe(false);
  });
});
