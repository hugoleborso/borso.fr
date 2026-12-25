// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { focusWhenPainted } from './focus-when-painted.adapter';

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('focusWhenPainted', () => {
  it('focuses the element the selector names once the next frame is painted', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame'] });
    const opener = document.createElement('button');
    opener.setAttribute('aria-label', 'Compte');
    document.body.append(opener);
    focusWhenPainted('[aria-label="Compte"]');
    expect(document.activeElement).not.toBe(opener);
    vi.advanceTimersToNextFrame();
    expect(document.activeElement).toBe(opener);
  });

  it('does nothing when no element matches', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame'] });
    focusWhenPainted('[aria-label="Absent"]');
    expect(() => vi.advanceTimersToNextFrame()).not.toThrow();
    expect(document.activeElement).toBe(document.body);
  });
});
