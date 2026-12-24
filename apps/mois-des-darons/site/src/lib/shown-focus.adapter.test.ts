import { afterEach, describe, expect, it } from 'vitest';
import { focusWhenShown } from './shown-focus.adapter';

afterEach(() => {
  document.body.replaceChildren();
});

// @FollowsBlueprint test-jsdom-gap-stub
describe('focusWhenShown', () => {
  it('moves the focus to the element that appears, and leaves it when it goes', () => {
    const button = document.createElement('button');
    document.body.append(button);
    focusWhenShown(button);
    expect(document.activeElement).toBe(button);
    focusWhenShown(null);
    expect(document.activeElement).toBe(button);
  });
});
