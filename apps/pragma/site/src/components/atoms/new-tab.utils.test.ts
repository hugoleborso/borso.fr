import { describe, expect, it } from 'vitest';
import { NEW_TAB_ATTRIBUTES } from './new-tab.utils';

// @FollowsBlueprint test-pure-unit
describe('NEW_TAB_ATTRIBUTES', () => {
  it('opens a new tab that cannot reach back to the page nor learn where it came from', () => {
    expect(NEW_TAB_ATTRIBUTES).toStrictEqual({ target: '_blank', rel: 'noreferrer noopener' });
  });
});
