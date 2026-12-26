// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CLICK_FOLLOWS_WITHIN_MS,
  holdLayoutThroughPress,
  PRESS_WHILE_TYPING_ATTRIBUTE,
} from './press-while-typing.adapter';

function isHeld(): boolean {
  return document.documentElement.hasAttribute(PRESS_WHILE_TYPING_ATTRIBUTE);
}

function fire(type: string): void {
  document.body.dispatchEvent(new Event(type, { bubbles: true }));
}

// @FollowsBlueprint test-pure-unit
describe('holdLayoutThroughPress', () => {
  beforeAll(() => holdLayoutThroughPress());

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '<textarea></textarea>';
    document.querySelector('textarea')?.focus();
  });

  afterEach(() => {
    fire('pointercancel');
    vi.useRealTimers();
  });

  it('holds the layout of typing from the press to the click, though the field lost the focus', () => {
    fire('pointerdown');
    document.querySelector('textarea')?.blur();
    fire('pointerup');
    expect(isHeld()).toBe(true);
    fire('click');
    expect(isHeld()).toBe(false);
  });

  it('holds nothing when no field had the focus', () => {
    document.querySelector('textarea')?.blur();
    fire('pointerdown');
    expect(isHeld()).toBe(false);
  });

  it.each(['checkbox', 'radio', 'range', 'file'])(
    'holds nothing when the focus is on a %s, which opens no keyboard',
    (type) => {
      document.body.innerHTML = `<input type="${type}">`;
      document.querySelector('input')?.focus();
      fire('pointerdown');
      expect(isHeld()).toBe(false);
    },
  );

  it('holds the layout when the focus is in an input of text', () => {
    document.body.innerHTML = '<input type="search">';
    document.querySelector('input')?.focus();
    fire('pointerdown');
    expect(isHeld()).toBe(true);
  });

  it('lets go when the press becomes a scroll', () => {
    fire('pointerdown');
    fire('pointercancel');
    expect(isHeld()).toBe(false);
  });

  it('lets go when no click follows, and a new press keeps its own hold', () => {
    fire('pointerdown');
    fire('pointerup');
    vi.advanceTimersByTime(CLICK_FOLLOWS_WITHIN_MS - 1);
    expect(isHeld()).toBe(true);
    fire('pointerdown');
    vi.advanceTimersByTime(CLICK_FOLLOWS_WITHIN_MS);
    expect(isHeld()).toBe(true);
    fire('pointerup');
    vi.advanceTimersByTime(CLICK_FOLLOWS_WITHIN_MS);
    expect(isHeld()).toBe(false);
  });
});
