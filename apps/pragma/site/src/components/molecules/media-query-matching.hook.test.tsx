// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BREAKPOINT_LG, BREAKPOINT_MD, useIsMediaQueryMatching } from './media-query-matching.hook';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

interface FakeMediaQueryList {
  matches: boolean;
  addEventListener: (event: string, listener: () => void) => void;
  removeEventListener: (event: string, listener: () => void) => void;
  _fire: () => void;
  _countListeners: () => number;
}

function setMatchMedia(list: FakeMediaQueryList): void {
  Object.defineProperty(window, 'matchMedia', {
    value: vi.fn(() => list),
    configurable: true,
    writable: true,
  });
}

function makeFakeMediaQuery(isInitiallyMatching: boolean): FakeMediaQueryList {
  const listeners = new Map<() => void, string>();
  const list: FakeMediaQueryList = {
    matches: isInitiallyMatching,
    addEventListener: (event, listener) => {
      listeners.set(listener, event);
    },
    removeEventListener: (event, listener) => {
      if (listeners.get(listener) === event) listeners.delete(listener);
    },
    _fire: () => {
      for (const [listener, event] of listeners) if (event === 'change') listener();
    },
    _countListeners: () => listeners.size,
  };
  return list;
}

function Probe({ query, sink }: { query: string; sink: (isMatching: boolean) => void }): null {
  const isValue = useIsMediaQueryMatching(query);
  sink(isValue);
  return null;
}

function WrittenMatch({ query }: { query: string }): string {
  return String(useIsMediaQueryMatching(query));
}

// @FollowsBlueprint test-hook-probe
describe('useIsMediaQueryMatching', () => {
  let container: HTMLDivElement;
  let root: Root;
  let originalMatchMedia: PropertyDescriptor | undefined;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    if (originalMatchMedia !== undefined) {
      Object.defineProperty(window, 'matchMedia', originalMatchMedia);
    }
  });

  it('returns true when the query matches at mount', () => {
    const list = makeFakeMediaQuery(true);
    setMatchMedia(list);
    let isLast = false;
    act(() => {
      root.render(
        <Probe query="(min-width: 768px)" sink={(isMatching) => (isLast = isMatching)} />,
      );
    });
    expect(isLast).toBe(true);
  });

  it('returns false when the query does not match at mount', () => {
    const list = makeFakeMediaQuery(false);
    setMatchMedia(list);
    let isLast = true;
    act(() => {
      root.render(
        <Probe query="(min-width: 1024px)" sink={(isMatching) => (isLast = isMatching)} />,
      );
    });
    expect(isLast).toBe(false);
  });

  it('re-renders with the new value when the MediaQueryList fires a change event', () => {
    const list = makeFakeMediaQuery(false);
    setMatchMedia(list);
    let isLast = true;
    act(() => {
      root.render(
        <Probe query="(min-width: 768px)" sink={(isMatching) => (isLast = isMatching)} />,
      );
    });
    expect(isLast).toBe(false);

    list.matches = true;
    act(() => {
      list._fire();
    });
    expect(isLast).toBe(true);
  });

  it('stops listening to the MediaQueryList once unmounted', () => {
    const list = makeFakeMediaQuery(false);
    setMatchMedia(list);
    act(() => {
      root.render(<Probe query="(min-width: 640px)" sink={() => undefined} />);
    });
    expect(list._countListeners()).toBe(1);

    act(() => root.render(null));
    expect(list._countListeners()).toBe(0);
  });

  it('answers no match on a server, where no screen can be measured', () => {
    setMatchMedia(makeFakeMediaQuery(true));
    const answers: boolean[] = [];
    renderToString(
      <Probe query="(min-width: 768px)" sink={(isMatching) => answers.push(isMatching)} />,
    );
    expect(answers).toEqual([false]);
  });

  it('exposes the BREAKPOINT_MD and BREAKPOINT_LG named constants', () => {
    expect(BREAKPOINT_MD).toBe('(min-width: 768px)');
    expect(BREAKPOINT_LG).toBe('(min-width: 1024px)');
  });

  it('listens to the change event of the query, and to nothing once unmounted', () => {
    const list = Object.assign(new EventTarget(), { matches: false });
    const matchMedia = vi.fn(() => list);
    Object.defineProperty(window, 'matchMedia', {
      value: matchMedia,
      configurable: true,
      writable: true,
    });
    act(() => root.render(<WrittenMatch query="(min-width: 500px)" />));
    expect(container.textContent).toBe('false');

    list.matches = true;
    act(() => {
      list.dispatchEvent(new Event('change'));
    });
    expect(container.textContent).toBe('true');

    act(() => root.render(null));
    matchMedia.mockClear();
    list.dispatchEvent(new Event('change'));
    expect(matchMedia).not.toHaveBeenCalled();
  });

  it('matches nothing on the server, which has no window to measure', () => {
    setMatchMedia(makeFakeMediaQuery(true));
    expect(renderToStaticMarkup(<WrittenMatch query="(min-width: 500px)" />)).toBe('false');
  });
});
