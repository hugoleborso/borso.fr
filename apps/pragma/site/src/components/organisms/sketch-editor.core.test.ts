import { describe, expect, it } from 'vitest';
import { isTimelineKnown } from './sketch-editor.core';

// @FollowsBlueprint test-pure-unit
describe('isTimelineKnown', () => {
  it('waits for the inspirations only when a clip needs one', () => {
    expect(isTimelineKnown([], 'loading')).toBe(true);
    expect(isTimelineKnown([{}], 'loading')).toBe(false);
    expect(isTimelineKnown([{}], 'unread')).toBe(false);
    expect(isTimelineKnown([{}], 'read')).toBe(true);
  });
});
