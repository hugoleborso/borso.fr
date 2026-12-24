import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { absorbSecondTouch } from './second-touch.adapter';

const TOUCH_EVENTS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];

function isTouchLetThrough(target: HTMLElement, eventName: string): boolean {
  return target.dispatchEvent(
    new MouseEvent(eventName, {
      bubbles: true,
      cancelable: true,
      detail: eventName === 'click' ? 1 : 0,
    }),
  );
}

// @FollowsBlueprint test-pure-unit
describe('absorbSecondTouch', () => {
  const button = document.createElement('button');
  const heard = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.append(button);
    for (const eventName of TOUCH_EVENTS) button.addEventListener(eventName, heard);
  });

  afterEach(() => {
    vi.runAllTimers();
    vi.useRealTimers();
    button.remove();
    heard.mockClear();
  });

  it.each(TOUCH_EVENTS)('keeps a %s from the page during half a second', (eventName) => {
    absorbSecondTouch();
    vi.advanceTimersByTime(499);
    expect(isTouchLetThrough(button, eventName)).toBe(false);
    expect(heard).not.toHaveBeenCalled();
  });

  it.each(TOUCH_EVENTS)('lets a %s through once half a second has passed', (eventName) => {
    absorbSecondTouch();
    vi.advanceTimersByTime(500);
    expect(isTouchLetThrough(button, eventName)).toBe(true);
    expect(heard).toHaveBeenCalledOnce();
  });

  it('lets a press from the keyboard through', () => {
    absorbSecondTouch();
    button.click();
    expect(heard).toHaveBeenCalledOnce();
  });

  it('keeps the touch from a listener set on the window after it', () => {
    absorbSecondTouch();
    window.addEventListener('click', heard, true);
    isTouchLetThrough(button, 'click');
    window.removeEventListener('click', heard, true);
    expect(heard).not.toHaveBeenCalled();
  });
});
