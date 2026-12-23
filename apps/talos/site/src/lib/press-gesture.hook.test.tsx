// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
