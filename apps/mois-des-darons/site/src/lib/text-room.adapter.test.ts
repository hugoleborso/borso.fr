import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitAtEachResize } from './text-room.adapter';

afterEach(() => {
  Reflect.deleteProperty(document, 'fonts');
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-node-adapter
describe('fitAtEachResize', () => {
  it('fits once where nothing can watch the room', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const fit = vi.fn();
    expect(fitAtEachResize(fit, [document.body])).toBeUndefined();
    expect(fit).toHaveBeenCalledOnce();
  });

  it('fits again when the room changes or a font arrives, until it is released', () => {
    const fonts = new EventTarget();
    Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly onResize: () => void) {}
        observe = (element: Element) => {
          observe(element);
          this.onResize();
        };
        disconnect = disconnect;
      },
    );
    const fit = vi.fn();
    const release = fitAtEachResize(fit, [document.body]);
    expect(observe).toHaveBeenCalledWith(document.body);
    expect(fit).toHaveBeenCalledTimes(2);
    fonts.dispatchEvent(new Event('loadingdone'));
    expect(fit).toHaveBeenCalledTimes(3);

    release?.();
    fonts.dispatchEvent(new Event('loadingdone'));
    expect(fit).toHaveBeenCalledTimes(3);
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
