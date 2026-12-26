// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { watchShown, whenPageIsVisible } from './page-visibility.adapter';

function buildHost(visibilityState: DocumentVisibilityState) {
  const events = new EventTarget();
  const host = {
    visibilityState,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
  };
  return {
    host,
    turn: (state: DocumentVisibilityState) => {
      host.visibilityState = state;
      events.dispatchEvent(new Event('visibilitychange'));
    },
  };
}

// @FollowsBlueprint test-pure-unit
describe('whenPageIsVisible', () => {
  it('answers at once on a visible page, and once only', () => {
    const { host, turn } = buildHost('visible');
    const onVisible = vi.fn();
    whenPageIsVisible(onVisible, host);
    turn('visible');
    expect(onVisible).toHaveBeenCalledTimes(1);
  });

  it('waits for the page to be seen, unless nobody waits any more', () => {
    const { host, turn } = buildHost('hidden');
    const onVisible = vi.fn();
    const onLeft = vi.fn();
    whenPageIsVisible(onVisible, host);
    whenPageIsVisible(onLeft, host)();
    turn('hidden');
    expect(onVisible).not.toHaveBeenCalled();
    turn('visible');
    expect(onVisible).toHaveBeenCalledTimes(1);
    expect(onLeft).not.toHaveBeenCalled();
  });
});

// @FollowsBlueprint test-pure-unit
describe('watchShown', () => {
  it('has nothing to watch while the element is not on the page', () => {
    const onShown = vi.fn();
    expect(watchShown(onShown)(null)).toBeUndefined();
    expect(onShown).not.toHaveBeenCalled();
  });

  it('tells once the element is on a page the member looks at', () => {
    const onShown = vi.fn();
    const stopWatching = watchShown(onShown)(document.createElement('p'));
    expect(onShown).toHaveBeenCalledTimes(1);
    stopWatching?.();
  });
});
