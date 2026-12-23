// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { swallowTrailingClick } from './trailing-click.adapter';

function clickBody(): MouseEvent {
  const click = new MouseEvent('click', { bubbles: true, cancelable: true });
  document.body.dispatchEvent(click);
  return click;
}

describe('the click that trails a gesture', () => {
  const heard = vi.fn();
  afterEach(() => {
    document.body.removeEventListener('click', heard);
    heard.mockReset();
  });

  it('is swallowed wherever it lands, and only the first one is', () => {
    document.body.addEventListener('click', heard);
    swallowTrailingClick();
    expect(clickBody().defaultPrevented).toBe(true);
    expect(heard).not.toHaveBeenCalled();
    expect(clickBody().defaultPrevented).toBe(false);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it.each(['pointerdown', 'keydown'])(
    'is no longer awaited once a %s starts a new press',
    (type) => {
      document.body.addEventListener('click', heard);
      swallowTrailingClick();
      document.body.dispatchEvent(new Event(type, { bubbles: true }));
      expect(clickBody().defaultPrevented).toBe(false);
      expect(heard).toHaveBeenCalledTimes(1);
    },
  );
});
