import { describe, expect, it } from 'vitest';
import { createSpacedQueue } from './spaced-queue.utils';

function buildQueue() {
  const clock = { now: 1_000_000 };
  const waits: number[] = [];
  const queue = createSpacedQueue({
    gapMilliseconds: 4000,
    readNow: () => new Date(clock.now),
    wait: async (milliseconds) => {
      waits.push(milliseconds);
      clock.now += milliseconds;
      await Promise.resolve();
    },
  });
  return { queue, clock, waits, signal: new AbortController().signal };
}

// @FollowsBlueprint test-pure-unit
describe('createSpacedQueue', () => {
  it('runs one job at a time, 4 seconds after the end of the one before', async () => {
    const { queue, clock, waits, signal } = buildQueue();
    const starts: number[] = [];
    async function runJob(): Promise<string> {
      starts.push(clock.now);
      await Promise.resolve();
      clock.now += 700;
      return `job ${starts.length}`;
    }
    const answers = await Promise.all([queue.run(runJob, signal), queue.run(runJob, signal)]);
    expect(answers).toEqual(['job 1', 'job 2']);
    expect(starts).toEqual([1_000_000, 1_004_700]);
    expect(waits).toEqual([4000]);
  });

  it('waits only for what is left of the gap', async () => {
    const { queue, clock, waits, signal } = buildQueue();
    await queue.run(async () => await Promise.resolve(1), signal);
    clock.now += 3000;
    await queue.run(async () => await Promise.resolve(2), signal);
    clock.now += 4000;
    await queue.run(async () => await Promise.resolve(3), signal);
    expect(waits).toEqual([1000]);
  });

  it('keeps the gap and goes on after a job that failed', async () => {
    const { queue, waits, signal } = buildQueue();
    await expect(
      queue.run(async () => await Promise.reject(new Error('refused')), signal),
    ).rejects.toThrow('refused');
    await expect(queue.run(async () => await Promise.resolve('next'), signal)).resolves.toBe(
      'next',
    );
    expect(waits).toEqual([4000]);
  });
});
