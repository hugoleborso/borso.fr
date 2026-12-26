import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChangeWaitsError } from './change-runner.setup';
import { sendFromOtherTab } from './other-tab-send.setup';

// @FollowsBlueprint test-query-hook
describe('sendFromOtherTab', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('holds the next change until the first one left', async () => {
    const client = new QueryClient();
    const first = vi.fn(() => Promise.resolve()).mockRejectedValueOnce(new ChangeWaitsError(true));
    const second = vi.fn(() => Promise.resolve());
    const sending = Promise.all([
      sendFromOtherTab(client, first),
      sendFromOtherTab(client, second),
    ]);
    await vi.advanceTimersByTimeAsync(500);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60_000);
    await sending;
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('waits as long as the verdict on a 500 asked', async () => {
    const attempt = vi
      .fn(() => Promise.resolve())
      .mockRejectedValueOnce(new ChangeWaitsError(false, 64_000));
    const sending = sendFromOtherTab(new QueryClient(), attempt);
    await vi.advanceTimersByTimeAsync(63_000);
    expect(attempt).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2_000);
    await sending;
    expect(attempt).toHaveBeenCalledTimes(2);
  });
});
