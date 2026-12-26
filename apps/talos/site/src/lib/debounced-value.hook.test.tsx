// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebouncedValue } from './debounced-value.hook';

const DELAY_MS = 400;

function QueryProbe(): JSX.Element {
  const { value, settledValue, onValueChanged } = useDebouncedValue('', DELAY_MS);
  return (
    <>
      <output>{`${value}/${settledValue}`}</output>
      <button onClick={() => onValueChanged('week')}>type</button>
    </>
  );
}

// @FollowsBlueprint test-hook-probe
describe('useDebouncedValue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows the typed value at once and settles on it once the typing has stopped', () => {
    render(<QueryProbe />);
    fireEvent.click(screen.getByText('type'));
    expect(screen.getByRole('status').textContent).toBe('week/');
    act(() => {
      vi.advanceTimersByTime(DELAY_MS);
    });
    expect(screen.getByRole('status').textContent).toBe('week/week');
  });

  it('leaves no timer behind when its component leaves the screen', () => {
    const { unmount } = render(<QueryProbe />);
    fireEvent.click(screen.getByText('type'));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
