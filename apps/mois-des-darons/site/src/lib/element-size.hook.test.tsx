import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useElementSize } from './element-size.hook';

function SizeProbe() {
  const { attach, size } = useElementSize();
  return (
    <p ref={attach} data-testid="probe">
      {size === null ? 'unknown' : `${size.width}x${size.height}`}
    </p>
  );
}

function giveRoom(width: number, height: number): void {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(height);
}

const readProbe = () => screen.getByTestId('probe').textContent;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'fonts');
});

// @FollowsBlueprint test-hook-probe
describe('useElementSize', () => {
  it('measures the element once where nothing can watch it', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    giveRoom(340, 90);
    render(<SizeProbe />);
    expect(readProbe()).toBe('340x90');
  });

  it('follows the element as it changes size, until it leaves', () => {
    Object.defineProperty(document, 'fonts', { configurable: true, value: new EventTarget() });
    const disconnect = vi.fn();
    const observers: (() => void)[] = [];
    const watched: Element[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(onResize: () => void) {
          observers.push(onResize);
        }
        observe(element: Element) {
          watched.push(element);
        }
        disconnect = disconnect;
      },
    );
    giveRoom(340, 90);
    const { unmount } = render(<SizeProbe />);
    expect(watched).toEqual([screen.getByTestId('probe')]);
    giveRoom(960, 400);
    act(() => {
      for (const resize of observers) resize();
    });
    expect(readProbe()).toBe('960x400');
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });
});
