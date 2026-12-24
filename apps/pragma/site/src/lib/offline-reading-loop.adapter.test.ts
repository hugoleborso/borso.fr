import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createOfflineReadingLoop } from './offline-reading-loop.adapter';
import type { OfflineReadingOutcome } from './queries/offline-reading.queries';

const RETRY_STALE_TIME = 300;

function createLoop(outcomes: OfflineReadingOutcome[], isMemberPresent = () => true) {
  const load = vi.fn(() => Promise.resolve(outcomes.shift() ?? 'done'));
  const start = createOfflineReadingLoop({
    load,
    isMemberPresent,
    retryStaleTime: RETRY_STALE_TIME,
  });
  return { load, start };
}

describe('createOfflineReadingLoop', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads once when nothing is cut', async () => {
    const { load, start } = createLoop(['done']);
    start(10);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load.mock.calls).toEqual([[10]]);
  });

  it('loads again after one second, then two, until nothing is cut', async () => {
    const { load, start } = createLoop(['cut', 'cut', 'done']);
    start(10);
    await vi.advanceTimersByTimeAsync(999);
    expect(load).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(load).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1_999);
    expect(load).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load.mock.calls).toEqual([[10], [RETRY_STALE_TIME], [RETRY_STALE_TIME]]);
  });

  it('starts again from one second at the next cut', async () => {
    const { load, start } = createLoop(['cut', 'done', 'cut']);
    start(10);
    await vi.advanceTimersByTimeAsync(5_000);
    start(10);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(load).toHaveBeenCalledTimes(4);
  });

  it('keeps one wait when two loads are cut together', async () => {
    const { load, start } = createLoop(['cut', 'cut', 'done']);
    start(10);
    start(10);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('drops the wait once another load went through', async () => {
    const { load, start } = createLoop(['cut', 'done']);
    start(10);
    await vi.advanceTimersByTimeAsync(0);
    start(10);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('waits for the member when nobody is there', async () => {
    const { load, start } = createLoop(['cut'], () => false);
    start(10);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
