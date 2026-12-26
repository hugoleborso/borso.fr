// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LONG_PRESS_DELAY_MS } from './press-gesture.core';
import { type PressGestureOptions, usePressGesture } from './press-gesture.hook';

interface ProbeProps {
  readonly onClick: () => void;
  readonly onSwipeLeft: () => void;
}

function PressProbe({ onClick, onSwipeLeft }: ProbeProps): JSX.Element {
  const press = usePressGesture({ onSwipeLeft });
  return (
    <div {...press.handlers}>
      <button type="button" onClick={onClick}>
        Carte
      </button>
    </div>
  );
}

function renderProbe(): ProbeProps & { readonly card: HTMLElement } {
  const props = { onClick: vi.fn(), onSwipeLeft: vi.fn() };
  render(<PressProbe {...props} />);
  return { ...props, card: screen.getByRole('button', { name: 'Carte' }) };
}

const START_X = 200;
const START_Y = 100;

function drag(card: HTMLElement, distance: number): void {
  fireEvent.pointerDown(card, { button: 0, clientX: START_X, clientY: START_Y });
  fireEvent.pointerMove(card, { clientX: START_X - distance, clientY: START_Y });
  fireEvent.pointerUp(card);
  fireEvent.click(card);
}

interface OffsetProbeProps {
  readonly options: PressGestureOptions;
  readonly onClick?: () => void;
}

function OffsetProbe({ options, onClick }: OffsetProbeProps): JSX.Element {
  const press = usePressGesture(options);
  return (
    <div {...press.handlers}>
      <button type="button" onClick={onClick}>
        Carte
      </button>
      <output>{press.swipeOffset}</output>
    </div>
  );
}

function readCard(): HTMLElement {
  return screen.getByRole('button', { name: 'Carte' });
}

function readOffset(): string | null {
  return screen.getByRole('status').textContent;
}

function pressCard(button = 0): void {
  fireEvent.pointerDown(readCard(), { button, clientX: START_X, clientY: START_Y });
}

function moveBy(distance: number): void {
  fireEvent.pointerMove(readCard(), { clientX: START_X + distance, clientY: START_Y });
}

function hold(milliseconds: number): void {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

// @FollowsBlueprint test-hook-probe
describe('usePressGesture', () => {
  afterEach(() => {
    cleanup();
  });

  it('lets a tap that did not move click', () => {
    const { card, onClick } = renderProbe();
    drag(card, 4);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('swallows the click that ends a drag released short of a swipe, and refuses nothing', () => {
    const { card, onClick, onSwipeLeft } = renderProbe();
    drag(card, 20);
    expect(onClick).not.toHaveBeenCalled();
    expect(onSwipeLeft).not.toHaveBeenCalled();
  });

  it('fires the swipe past its threshold and swallows its click, then lets the next tap through', () => {
    const { card, onClick, onSwipeLeft } = renderProbe();
    drag(card, 100);
    expect(onSwipeLeft).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
    drag(card, 0);
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('usePressGesture swipe offset', () => {
  afterEach(() => {
    cleanup();
  });

  it('follows a drag to the left and not to the right when only the left swipe is offered', () => {
    render(<OffsetProbe options={{ onSwipeLeft: vi.fn() }} />);
    pressCard();
    moveBy(40);
    expect(readOffset()).toBe('0');
    moveBy(-40);
    expect(readOffset()).toBe('-40');
  });

  it('follows a drag to the right and not to the left when only the right swipe is offered', () => {
    render(<OffsetProbe options={{ onSwipeRight: vi.fn() }} />);
    pressCard();
    moveBy(-40);
    expect(readOffset()).toBe('0');
    moveBy(40);
    expect(readOffset()).toBe('40');
  });

  it('returns to rest when the finger lifts short of a swipe', () => {
    render(<OffsetProbe options={{ onSwipeLeft: vi.fn() }} />);
    pressCard();
    moveBy(-40);
    fireEvent.pointerUp(readCard());
    expect(readOffset()).toBe('0');
  });

  it('leaves the card where the drag brought it when its swipe is withdrawn under the finger', () => {
    const { rerender } = render(<OffsetProbe options={{ onSwipeLeft: vi.fn() }} />);
    pressCard();
    moveBy(-40);
    rerender(<OffsetProbe options={{}} />);
    moveBy(-60);
    expect(readOffset()).toBe('-40');
  });

  it('fires the right swipe past its threshold, and never the left one', () => {
    const onSwipeRight = vi.fn();
    const onSwipeLeft = vi.fn();
    render(<OffsetProbe options={{ onSwipeRight, onSwipeLeft }} />);
    pressCard();
    moveBy(100);
    fireEvent.pointerUp(readCard());
    expect(onSwipeRight).toHaveBeenCalledOnce();
    expect(onSwipeLeft).not.toHaveBeenCalled();
  });

  it('ignores a drag of the secondary button', () => {
    render(<OffsetProbe options={{ onSwipeLeft: vi.fn() }} />);
    pressCard(2);
    moveBy(-40);
    expect(readOffset()).toBe('0');
  });

  it('lets the click after a secondary button press through', () => {
    const onClick = vi.fn();
    render(<OffsetProbe options={{}} onClick={onClick} />);
    pressCard(2);
    fireEvent.pointerUp(readCard());
    fireEvent.click(readCard());
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('throws nothing when the pointer passes over without a press', () => {
    const recordThrown = vi.fn((event: ErrorEvent) => event.preventDefault());
    window.addEventListener('error', recordThrown);
    render(<OffsetProbe options={{ onSwipeLeft: vi.fn() }} />);
    moveBy(-40);
    window.removeEventListener('error', recordThrown);
    expect(recordThrown).not.toHaveBeenCalled();
    expect(readOffset()).toBe('0');
  });
});

describe('usePressGesture long press', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('fires once the card is held for the whole delay, and swallows the click that follows', () => {
    const onLongPress = vi.fn();
    const onClick = vi.fn();
    render(<OffsetProbe options={{ onLongPress }} onClick={onClick} />);
    pressCard();
    hold(LONG_PRESS_DELAY_MS - 1);
    expect(onLongPress).not.toHaveBeenCalled();
    hold(1);
    expect(onLongPress).toHaveBeenCalledOnce();
    fireEvent.pointerUp(readCard());
    fireEvent.click(readCard());
    expect(onClick).not.toHaveBeenCalled();
  });

  it('does not fire when the finger lifts before the delay', () => {
    const onLongPress = vi.fn();
    render(<OffsetProbe options={{ onLongPress }} />);
    pressCard();
    fireEvent.pointerUp(readCard());
    hold(LONG_PRESS_DELAY_MS);
    expect(onLongPress).not.toHaveBeenCalled();
  });

  it('does not fire when the card left the screen under the finger', () => {
    const onLongPress = vi.fn();
    const { unmount } = render(<OffsetProbe options={{ onLongPress }} />);
    pressCard();
    unmount();
    hold(LONG_PRESS_DELAY_MS);
    expect(onLongPress).not.toHaveBeenCalled();
  });

  it('does not fire when the finger moved before the delay', () => {
    const onLongPress = vi.fn();
    render(<OffsetProbe options={{ onLongPress }} />);
    pressCard();
    moveBy(-20);
    hold(LONG_PRESS_DELAY_MS);
    expect(onLongPress).not.toHaveBeenCalled();
  });

  it('lets the click through after a long hold when no long press is offered', () => {
    const onClick = vi.fn();
    render(<OffsetProbe options={{}} onClick={onClick} />);
    pressCard();
    hold(LONG_PRESS_DELAY_MS);
    fireEvent.pointerUp(readCard());
    fireEvent.click(readCard());
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('keeps the context menu of the browser closed only when a long press is offered', () => {
    const { rerender } = render(<OffsetProbe options={{ onLongPress: vi.fn() }} />);
    expect(fireEvent.contextMenu(readCard())).toBe(false);
    rerender(<OffsetProbe options={{}} />);
    expect(fireEvent.contextMenu(readCard())).toBe(true);
  });
});
