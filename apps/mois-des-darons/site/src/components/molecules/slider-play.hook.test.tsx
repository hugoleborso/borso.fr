import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSliderPlay } from './slider-play.hook';

const STEP = 100;

function PlayProbe({ positionCount }: { readonly positionCount: number }) {
  const { position, lastPosition, isPlaying, moveTo, togglePlay, pause, pauseOnceGone } =
    useSliderPlay(positionCount, STEP);
  return (
    <div ref={pauseOnceGone}>
      <output>{`${position}/${lastPosition} ${isPlaying ? 'playing' : 'still'}`}</output>
      <button type="button" onClick={togglePlay}>
        toggle
      </button>
      <button type="button" onClick={pause}>
        pause
      </button>
      <button
        type="button"
        onClick={() => {
          moveTo(1);
        }}
      >
        move
      </button>
    </div>
  );
}

const read = () => screen.getByRole('status').textContent;
const press = (name: string) => {
  act(() => {
    screen.getByRole('button', { name }).click();
  });
};
const wait = (steps: number) => {
  act(() => {
    vi.advanceTimersByTime(steps * STEP);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// @FollowsBlueprint test-hook-probe
describe('useSliderPlay', () => {
  it('opens on the last position, and follows it until somebody moves the slider', () => {
    const { rerender } = render(<PlayProbe positionCount={4} />);
    expect(read()).toBe('3/3 still');
    rerender(<PlayProbe positionCount={5} />);
    expect(read()).toBe('4/4 still');
    press('move');
    rerender(<PlayProbe positionCount={6} />);
    expect(read()).toBe('1/5 still');
    rerender(<PlayProbe positionCount={0} />);
    expect(read()).toBe('0/0 still');
  });

  it('starts over from the last position, and stops once back there', () => {
    render(<PlayProbe positionCount={3} />);
    press('toggle');
    expect(read()).toBe('0/2 playing');
    wait(1);
    expect(read()).toBe('1/2 playing');
    wait(1);
    expect(read()).toBe('2/2 still');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('goes on from where it was paused', () => {
    render(<PlayProbe positionCount={4} />);
    press('move');
    press('toggle');
    expect(read()).toBe('1/3 playing');
    wait(1);
    press('toggle');
    wait(3);
    expect(read()).toBe('2/3 still');
  });

  it('stops when a finger takes the slider or moves it', () => {
    render(<PlayProbe positionCount={4} />);
    press('toggle');
    press('pause');
    wait(3);
    expect(read()).toBe('0/3 still');
    press('toggle');
    press('move');
    wait(3);
    expect(read()).toBe('1/3 still');
  });

  it('stops when the component leaves the page', () => {
    const { unmount } = render(<PlayProbe positionCount={4} />);
    press('toggle');
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
