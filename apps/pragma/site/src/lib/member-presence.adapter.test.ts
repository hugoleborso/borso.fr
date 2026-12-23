// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ABSENCE_DELAY_MS, watchMemberPresence } from './member-presence.adapter';

const GATEWAY_IDLE_TIMEOUT_MS = 600_000;

function buildHost() {
  return Object.assign(new EventTarget(), { document: new EventTarget() });
}

// @FollowsBlueprint test-pure-unit
describe('whether a member is in front of the page', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts the member as gone before the gateway closes the idle socket, and says so once', () => {
    const presence = watchMemberPresence(buildHost(), () => false);
    const listener = vi.fn();
    presence.onChange(listener);
    vi.advanceTimersByTime(ABSENCE_DELAY_MS - 1);
    expect(presence.isPresent()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(presence.isPresent()).toBe(false);
    vi.advanceTimersByTime(ABSENCE_DELAY_MS * 3);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(ABSENCE_DELAY_MS).toBeLessThan(GATEWAY_IDLE_TIMEOUT_MS);
  });

  it.each(['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll'])(
    'brings the member back on a %s, and waits the whole delay again',
    (gesture) => {
      const host = buildHost();
      const presence = watchMemberPresence(host, () => false);
      const listener = vi.fn();
      presence.onChange(listener);
      vi.advanceTimersByTime(ABSENCE_DELAY_MS);
      host.dispatchEvent(new Event(gesture));
      expect(presence.isPresent()).toBe(true);
      expect(listener).toHaveBeenCalledTimes(2);
      host.dispatchEvent(new Event(gesture));
      expect(listener).toHaveBeenCalledTimes(2);
      vi.advanceTimersByTime(ABSENCE_DELAY_MS - 1);
      expect(presence.isPresent()).toBe(true);
    },
  );

  it('promises the browser never to hold a gesture back, so a wheel scrolls without waiting', () => {
    const host = buildHost();
    const listen = vi.spyOn(host, 'addEventListener');
    watchMemberPresence(host, () => false);
    expect(listen.mock.calls.map(([gesture, , options]) => [gesture, options])).toEqual(
      ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll'].map((gesture) => [
        gesture,
        { capture: true, passive: true },
      ]),
    );
  });

  it('hears a scroll inside a list, which does not bubble', () => {
    const presence = watchMemberPresence(window, () => false);
    vi.advanceTimersByTime(ABSENCE_DELAY_MS);
    const list = document.body.appendChild(document.createElement('div'));
    list.dispatchEvent(new Event('scroll'));
    expect(presence.isPresent()).toBe(true);
  });

  it('brings the member back when the page is shown again', () => {
    const host = buildHost();
    const presence = watchMemberPresence(host, () => false);
    vi.advanceTimersByTime(ABSENCE_DELAY_MS);
    host.document.dispatchEvent(new Event('visibilitychange'));
    expect(presence.isPresent()).toBe(true);
  });

  it('keeps a screen held awake live without a touch, until it is let go', () => {
    const screen = { isHeld: true };
    const presence = watchMemberPresence(buildHost(), () => screen.isHeld);
    vi.advanceTimersByTime(ABSENCE_DELAY_MS * 3);
    expect(presence.isPresent()).toBe(true);
    screen.isHeld = false;
    vi.advanceTimersByTime(ABSENCE_DELAY_MS);
    expect(presence.isPresent()).toBe(false);
  });
});
