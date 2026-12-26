// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActionBar } from './ActionBar';

const observed: Element[] = [];
const resizeCallbacks: (() => void)[] = [];
const disconnect = vi.fn();

// @FollowsBlueprint test-jsdom-gap-stub
class RecordingResizeObserver {
  constructor(callback: () => void) {
    resizeCallbacks.push(callback);
  }
  observe(element: Element): void {
    observed.push(element);
  }
  unobserve = vi.fn();
  disconnect = disconnect;
}

function setScrollbarRoom(shell: Element, room: number): void {
  Object.defineProperty(shell, 'offsetWidth', { value: 412, configurable: true });
  Object.defineProperty(shell, 'clientWidth', { value: 412 - room, configurable: true });
  for (const resize of resizeCallbacks) resize();
}

// @FollowsBlueprint test-component-render
describe('the bar of actions held above the tab bar', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    observed.length = 0;
    resizeCallbacks.length = 0;
    disconnect.mockClear();
  });

  it('stops beside the scrollbar of the shell, and follows it when it goes', () => {
    vi.stubGlobal('ResizeObserver', RecordingResizeObserver);
    const { unmount } = render(
      <div data-app-scroll data-testid="shell">
        <ActionBar place="held">
          <button type="button">Done</button>
        </ActionBar>
      </div>,
    );
    const shell = screen.getByTestId('shell');
    const frame = screen.getByRole('button').parentElement?.parentElement;
    expect(observed).toEqual([shell]);
    setScrollbarRoom(shell, 15);
    expect(frame?.style.right).toBe('15px');
    setScrollbarRoom(shell, 0);
    expect(frame?.style.right).toBe('0px');
    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('watches nothing outside the shell', () => {
    vi.stubGlobal('ResizeObserver', RecordingResizeObserver);
    render(
      <ActionBar>
        <button type="button">Done</button>
      </ActionBar>,
    );
    expect(observed).toEqual([]);
  });
});
