import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useIsTextCut } from './cut-text.hook';

const BOX_HEIGHT = 48;
const observe = vi.fn();
const disconnect = vi.fn();
const resizeCallbacks: (() => void)[] = [];
const fontSet = new EventTarget();
const UNDRAWN: { readonly element: HTMLElement | null } = { element: null };

function drawText(textHeight: number): HTMLElement {
  const text = document.createElement('p');
  vi.spyOn(text, 'clientHeight', 'get').mockReturnValue(BOX_HEIGHT);
  growTo(text, textHeight);
  return text;
}

function growTo(text: HTMLElement, textHeight: number): void {
  vi.spyOn(text, 'scrollHeight', 'get').mockReturnValue(textHeight);
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resizeCallbacks.push(callback);
      }
      observe = observe;
      disconnect = disconnect;
    },
  );
  Object.defineProperty(document, 'fonts', { configurable: true, value: fontSet });
});

afterEach(() => {
  cleanup();
  resizeCallbacks.length = 0;
  Reflect.deleteProperty(document, 'fonts');
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

// @FollowsBlueprint test-hook-probe
describe('useIsTextCut', () => {
  it('cuts nothing before the text is drawn', () => {
    expect(renderHook(() => useIsTextCut(null)).result.current).toBe(false);
    expect(observe).not.toHaveBeenCalled();
  });

  it('tells a text taller than its box from a whole one, even where nothing can watch it', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const long = drawText(120);
    const short = drawText(BOX_HEIGHT);
    expect(renderHook(() => useIsTextCut(long)).result.current).toBe(true);
    expect(renderHook(() => useIsTextCut(short)).result.current).toBe(false);
  });

  it('answers again when the box changes size or the font arrives', () => {
    const text = drawText(BOX_HEIGHT);
    const { result } = renderHook(() => useIsTextCut(text));
    expect(observe).toHaveBeenCalledWith(text);
    growTo(text, 120);
    act(() => {
      for (const callback of resizeCallbacks) callback();
    });
    expect(result.current).toBe(true);
    growTo(text, BOX_HEIGHT);
    act(() => {
      fontSet.dispatchEvent(new Event('loadingdone'));
    });
    expect(result.current).toBe(false);
  });

  it('watches the text drawn after the first render, and nothing once it is gone', () => {
    const text = drawText(120);
    const stopListening = vi.spyOn(fontSet, 'removeEventListener');
    const { result, rerender, unmount } = renderHook(
      ({ element }: { readonly element: HTMLElement | null }) => useIsTextCut(element),
      { initialProps: UNDRAWN },
    );
    rerender({ element: text });
    expect(result.current).toBe(true);
    expect(observe).toHaveBeenCalledWith(text);
    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(stopListening).toHaveBeenCalledWith('loadingdone', expect.any(Function));
  });
});
