import { act } from '@testing-library/react';
import { vi } from 'vitest';

const LONGEST_WAIT_MS = 1_000;
const WAIT_STEP_MS = 50;

export function startFakeClock(): void {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  });
}

export async function passTime(milliseconds: number): Promise<void> {
  await act(async () => await vi.advanceTimersByTimeAsync(milliseconds));
}

// @FollowsBlueprint test-fixtures-object-mother
export async function passTimeUntil(
  check: () => unknown,
  { stepMs = WAIT_STEP_MS, longestMs = LONGEST_WAIT_MS } = {},
): Promise<void> {
  for (let passed = 0; passed < longestMs; passed += stepMs) {
    try {
      await check();
      return;
    } catch {
      await passTime(stepMs);
    }
  }
  await check();
}
