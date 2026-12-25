// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startCascade, stopCascade } from './cascade-timer';

const LONGER_THAN_TWO_CASCADE_STEPS_MS = 12_000;

function readSeed(): string | null {
  return new URLSearchParams(window.location.search).get('seed');
}

describe('the cascade', () => {
  afterEach(() => {
    stopCascade();
    vi.useRealTimers();
  });

  it('replaces the history entry at each step rather than adding one', () => {
    vi.useFakeTimers();
    const entriesBefore = window.history.length;
    const seedBefore = readSeed();

    startCascade();
    vi.advanceTimersByTime(LONGER_THAN_TWO_CASCADE_STEPS_MS);

    expect(readSeed()).not.toBe(seedBefore);
    expect(window.history.length).toBe(entriesBefore);
  });
});
