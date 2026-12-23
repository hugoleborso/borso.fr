// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  navigate,
  readPathname,
  readSearch,
  readServerSearch,
  replaceLocation,
  subscribeLocation,
} from './navigation';

// @FollowsBlueprint test-pure-unit
describe('navigation', () => {
  const listener = vi.fn();
  let unsubscribe: (() => void) | undefined;

  beforeEach(() => {
    globalThis.history.pushState({}, '', '/compte?reset=abc');
    listener.mockClear();
    unsubscribe = subscribeLocation(listener);
  });

  afterEach(() => {
    unsubscribe?.();
    globalThis.history.replaceState({}, '', '/');
  });

  it('drops the query string when it navigates to the same page without one', () => {
    expect(readSearch()).toBe('?reset=abc');
    navigate('/compte');
    expect(readPathname()).toBe('/compte');
    expect(readSearch()).toBe('');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the address is already the one asked for', () => {
    const historyLength = globalThis.history.length;
    navigate('/compte?reset=abc');
    expect(globalThis.history.length).toBe(historyLength);
    expect(listener).not.toHaveBeenCalled();
  });

  it('replaces the address without leaving the former one behind the back button', () => {
    const historyLength = globalThis.history.length;
    replaceLocation('/compte');
    expect(readSearch()).toBe('');
    expect(globalThis.history.length).toBe(historyLength);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('reads no query string on the server', () => {
    expect(readServerSearch()).toBe('');
  });
});
