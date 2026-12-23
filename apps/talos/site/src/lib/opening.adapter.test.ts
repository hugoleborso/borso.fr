// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  hasOpeningPlayed,
  shouldOpenThisLoad,
  isMotionReduced,
  didRecordOpening,
  measureDockTarget,
  readViewport,
  setDockTargetHidden,
} from './opening.adapter';

function mountDockTarget(): HTMLImageElement {
  const logo = document.createElement('img');
  logo.setAttribute('data-opening-dock', '');
  logo.getBoundingClientRect = () => DOMRect.fromRect({ x: 16, y: 12, width: 30, height: 28 });
  document.body.append(logo);
  return logo;
}

function refuse(): never {
  throw new Error('QuotaExceededError');
}

describe('the opening session flag', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is unset in a fresh session, then set once marked', () => {
    expect(hasOpeningPlayed()).toBe(false);
    expect(didRecordOpening()).toBe(true);
    expect(window.sessionStorage.getItem('talos.opening-played')).toBe('1');
    expect(hasOpeningPlayed()).toBe(true);
  });

  it('ignores any other value under the key', () => {
    window.sessionStorage.setItem('talos.opening-played', 'yes');
    expect(hasOpeningPlayed()).toBe(false);
  });

  it('swallows a storage that refuses the write, as a full quota does', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
    expect(didRecordOpening()).toBe(false);
  });
});

describe('shouldOpenThisLoad', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('plays on the first load of a session and never again on a reload', () => {
    expect(shouldOpenThisLoad(false)).toBe(true);
    expect(window.sessionStorage.getItem('talos.opening-played')).toBe('1');
    expect(shouldOpenThisLoad(false)).toBe(false);
  });

  it('does not play under reduced motion, and still records the session', () => {
    expect(shouldOpenThisLoad(true)).toBe(false);
    expect(hasOpeningPlayed()).toBe(true);
  });
});

describe('isMotionReduced', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([true, false])('answers the reduced motion query as %s', (matches) => {
    const matchMedia = vi.fn(() => ({ matches }));
    vi.stubGlobal('matchMedia', matchMedia);
    expect(isMotionReduced()).toBe(matches);
    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  });
});

describe('readViewport', () => {
  it('reads the inner size of the window', () => {
    expect(readViewport()).toEqual({ width: window.innerWidth, height: window.innerHeight });
  });
});

describe('the dock target', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('measures the header logo in viewport coordinates', () => {
    mountDockTarget();
    expect(measureDockTarget()).toEqual({ left: 16, top: 12, width: 30, height: 28 });
  });

  it('measures nothing when no header logo is on screen', () => {
    expect(measureDockTarget()).toBeNull();
  });

  it('hides the header logo while the coin flies to it, then shows it again', () => {
    const logo = mountDockTarget();
    setDockTargetHidden(true);
    expect(logo.style.visibility).toBe('hidden');
    setDockTargetHidden(false);
    expect(logo.style.visibility).toBe('');
  });

  it('does nothing to hide when no header logo is on screen', () => {
    expect(() => {
      setDockTargetHidden(true);
    }).not.toThrow();
  });
});
