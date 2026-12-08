import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type JSX, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LONG_PRESS_DELAY_MS } from './press-gesture.core';
import { usePressGesture } from './press-gesture.hook';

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

function HoldProbe({ onClose }: { readonly onClose: () => void }): JSX.Element {
  const [isSheetShown, setIsSheetShown] = useState(false);
  const press = usePressGesture({
    onLongPress: () => {
      setIsSheetShown(true);
    },
  });
  return (
    <div>
      <button type="button" {...press.handlers}>
        Carte
      </button>
      {isSheetShown ? (
        <button type="button" onClick={onClose}>
          Fermer
        </button>
      ) : null}
    </div>
  );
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

  it('swallows the click its own lift sends on the sheet a long press opened, then lets the next tap through', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(<HoldProbe onClose={onClose} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Carte' }), { button: 0 });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
    });
    const scrim = screen.getByRole('button', { name: 'Fermer' });
    fireEvent.pointerUp(scrim);
    fireEvent.click(scrim);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(scrim);
    fireEvent.click(scrim);
    expect(onClose).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it('swallows nothing when the lift sends no click, as a phone may not', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(<HoldProbe onClose={onClose} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Carte' }), { button: 0 });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
    });
    const scrim = screen.getByRole('button', { name: 'Fermer' });
    fireEvent.pointerDown(scrim);
    fireEvent.click(scrim);
    expect(onClose).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it('swallows nothing once a key is pressed after the hold, so a keyboard user is never swallowed', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(<HoldProbe onClose={onClose} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Carte' }), { button: 0 });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DELAY_MS);
    });
    const scrim = screen.getByRole('button', { name: 'Fermer' });
    fireEvent.keyDown(scrim, { key: 'Enter' });
    fireEvent.click(scrim);
    expect(onClose).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
});
