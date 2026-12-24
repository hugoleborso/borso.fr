// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useMessageRoom } from './message-room.hook';

const ONE_CUT_LINE = 104;
const NAME_ROW = 50;

function Probe({ hasFrame, hasText }: { hasFrame: boolean; hasText: boolean }): JSX.Element {
  const { droppedCount, trackFrame, measureMessage } = useMessageRoom();
  trackFrame(hasFrame ? null : document.createElement('div'));
  return (
    <main>
      {hasFrame ? <div ref={trackFrame} /> : null}
      <div ref={measureMessage} data-dropped={droppedCount} data-testid="message">
        {hasText ? <p data-cut-text="">Bonjour</p> : null}
      </div>
    </main>
  );
}

function readDropped(): string | undefined {
  return screen.getByTestId('message').dataset.dropped;
}

// @FollowsBlueprint test-jsdom-gap-stub
describe('useMessageRoom', () => {
  const resizes = new Map<Element, () => void>();
  const disconnect = vi.fn();
  const screenRoom = { height: 0 };

  beforeEach(() => {
    resizes.clear();
    disconnect.mockClear();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        readonly callback: () => void;
        constructor(callback: () => void) {
          this.callback = callback;
        }
        observe(target: Element): void {
          resizes.set(target, this.callback);
        }
        disconnect = disconnect;
      },
    );
    Object.defineProperty(document, 'fonts', { value: new EventTarget(), configurable: true });
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(500);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function read(
      this: HTMLElement,
    ) {
      return screenRoom.height + NAME_ROW * Number(this.dataset.dropped);
    });
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(document, 'fonts');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function resizeFrame(height: number): void {
    screenRoom.height = height;
    act(() => resizes.get(screen.getByRole('main'))?.());
  }

  it('drops names until the message shows a line, and starts again when the screen changes', () => {
    screenRoom.height = ONE_CUT_LINE - 2 * NAME_ROW;
    render(<Probe hasFrame hasText />);
    expect(readDropped()).toBe('2');
    resizeFrame(ONE_CUT_LINE);
    expect(readDropped()).toBe('0');
    resizeFrame(ONE_CUT_LINE - NAME_ROW);
    expect(readDropped()).toBe('1');
    cleanup();
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('drops nobody while no message is drawn, and watches nothing outside a screen', () => {
    render(<Probe hasFrame={false} hasText={false} />);
    expect(readDropped()).toBe('0');
    expect(resizes.size).toBe(0);
  });
});
