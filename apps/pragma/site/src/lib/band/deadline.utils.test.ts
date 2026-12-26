import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DeadlineError, withinDeadline } from './deadline.utils';

// @FollowsBlueprint test-pure-unit
describe('withinDeadline', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives the answer that arrives in time and leaves no timer behind', async () => {
    await expect(withinDeadline(Promise.resolve('read'), 10)).resolves.toBe('read');
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('passes on a failure that arrives in time', async () => {
    await expect(withinDeadline(Promise.reject(new Error('closed')), 10)).rejects.toThrow('closed');
  });

  it('gives up on an operation that never answers', async () => {
    const failure = withinDeadline(new Promise(() => undefined), 10).catch(
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(10);
    expect(await failure).toBeInstanceOf(DeadlineError);
    expect(await failure).toMatchObject({
      name: 'DeadlineError',
      message: 'no answer after 10 ms',
    });
  });
});
