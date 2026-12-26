// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSettledValue } from './settled-value.hook';

const DELAY_MS = 400;

function QueryProbe(): JSX.Element {
  const { settledValue, settleLater, settleNow } = useSettledValue('', DELAY_MS);
  return (
    <>
      <output>{settledValue}</output>
      <button onClick={() => settleLater('Bohemian')}>type</button>
      <button onClick={() => settleNow('')}>clear</button>
    </>
  );
}

// @FollowsBlueprint test-hook-probe
describe('useSettledValue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows the value once the typing has stopped, and clears it at once', () => {
    render(<QueryProbe />);
    fireEvent.click(screen.getByText('type'));
    expect(screen.getByRole('status').textContent).toBe('');
    act(() => {
      vi.advanceTimersByTime(DELAY_MS);
    });
    expect(screen.getByRole('status').textContent).toBe('Bohemian');
    fireEvent.click(screen.getByText('clear'));
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('leaves no timer behind when its component leaves the screen', () => {
    const { unmount } = render(<QueryProbe />);
    fireEvent.click(screen.getByText('type'));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
