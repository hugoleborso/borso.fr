// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFailedSend } from './failed-send.hook';
import { REFUSAL_SHOWN_MILLISECONDS } from './log-order.core';

function FailureProbe() {
  const { isShown, show, clear } = useFailedSend();
  return (
    <div>
      <p data-testid="shown">{String(isShown)}</p>
      <button type="button" onClick={show}>
        fail
      </button>
      <button type="button" onClick={clear}>
        retry
      </button>
    </div>
  );
}

function press(label: string): void {
  act(() => {
    screen.getByText(label).click();
  });
}

function wait(milliseconds: number): void {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

function readShown(): string | null {
  return screen.getByTestId('shown').textContent;
}

// @FollowsBlueprint test-hook-probe
describe('useFailedSend', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    render(<FailureProbe />);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows a failure as long as a refusal, then takes it away', () => {
    expect(readShown()).toBe('false');
    press('fail');
    wait(REFUSAL_SHOWN_MILLISECONDS - 1);
    expect(readShown()).toBe('true');
    wait(1);
    expect(readShown()).toBe('false');
  });

  it('takes the failure away when the action is tried again', () => {
    press('fail');
    press('retry');
    expect(readShown()).toBe('false');
  });

  it('gives a second failure its whole time', () => {
    press('fail');
    wait(REFUSAL_SHOWN_MILLISECONDS - 1);
    press('fail');
    wait(REFUSAL_SHOWN_MILLISECONDS - 1);
    expect(readShown()).toBe('true');
  });
});
