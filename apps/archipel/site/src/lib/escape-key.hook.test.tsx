// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type EscapeReader, useEscapeKey } from './escape-key.hook';

interface ProbeProps {
  readonly onEscape: (() => void) | null;
  readonly reader: EscapeReader;
}

function Probe({ onEscape, reader }: ProbeProps) {
  useEscapeKey(onEscape, reader);
  return null;
}

function pressKey(key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  document.body.dispatchEvent(event);
  return event;
}

// @FollowsBlueprint test-hook-probe
describe('useEscapeKey', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('lets a layer take the Escape before the band under it, so one press closes the topmost surface only', () => {
    const order: string[] = [];
    render(
      <>
        <Probe reader="band" onEscape={() => order.push('band')} />
        <Probe reader="layer" onEscape={() => order.push('layer')} />
      </>,
    );
    const escape = pressKey('Escape');
    expect(escape.defaultPrevented).toBe(true);
    expect(order).toStrictEqual(['layer']);
  });

  it('cancels the band on Escape alone, and leaves the key unhandled for the page', () => {
    const onEscape = vi.fn();
    render(<Probe reader="band" onEscape={onEscape} />);
    expect(pressKey('Enter').defaultPrevented).toBe(false);
    expect(onEscape).not.toHaveBeenCalled();
    expect(pressKey('Escape').defaultPrevented).toBe(false);
    expect(onEscape).toHaveBeenCalledOnce();
  });

  it('listens to nothing while there is nothing to close', () => {
    const listen = vi.spyOn(document, 'addEventListener');
    render(<Probe reader="layer" onEscape={null} />);
    expect(listen.mock.calls.filter(([type]) => type === 'keydown')).toStrictEqual([]);
  });

  it('calls the latest callback and stops once the surface is gone', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = render(<Probe reader="layer" onEscape={first} />);
    rerender(<Probe reader="layer" onEscape={second} />);
    pressKey('Escape');
    expect([first.mock.calls.length, second.mock.calls.length]).toStrictEqual([0, 1]);
    unmount();
    expect(pressKey('Escape').defaultPrevented).toBe(false);
    expect(second).toHaveBeenCalledOnce();
  });

  it('stops a band too once it is gone', () => {
    const onEscape = vi.fn();
    const { unmount } = render(<Probe reader="band" onEscape={onEscape} />);
    unmount();
    pressKey('Escape');
    expect(onEscape).not.toHaveBeenCalled();
  });
});
