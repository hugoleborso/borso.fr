import { afterEach, describe, expect, it, vi } from 'vitest';
import { createChangeLeader, readTabLocks, type TabLocks } from './change-leader.adapter';

type HoldLock = Parameters<TabLocks['request']>[2];

function createFakeLocks(): TabLocks {
  const waiting: (() => void)[] = [];
  let isHeld = false;
  const hold = async (run: HoldLock): Promise<void> => {
    isHeld = true;
    try {
      await run({ name: 'lock', mode: 'exclusive' });
    } finally {
      isHeld = false;
      waiting.shift()?.();
    }
  };
  const request: TabLocks['request'] = async (_name, options, run) => {
    if (!isHeld) {
      await hold(run);
      return;
    }
    if (options.ifAvailable === true) {
      await run(null);
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const start = (): void => {
        if (options.signal?.aborted === true) waiting.shift()?.();
        else resolve(hold(run));
      };
      waiting.push(start);
      options.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
    });
  };
  return { request };
}

// @FollowsBlueprint test-pure-unit
describe('createChangeLeader', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('leads at once when no other tab does', async () => {
    const leader = createChangeLeader(createFakeLocks());
    expect(leader.isLeader()).toBe(false);
    expect(await leader.requestLeadership()).toBe(true);
    expect(leader.isLeader()).toBe(true);
  });

  it('says it is released only once the lock is given back', async () => {
    const leader = createChangeLeader(createFakeLocks());
    await leader.requestLeadership();
    const onReleased = vi.fn();
    const released = leader.whenReleased().then(onReleased);
    await new Promise((resolve) => setTimeout(resolve));
    expect(onReleased).not.toHaveBeenCalled();
    leader.releaseLeadership();
    await released;
    expect(onReleased).toHaveBeenCalledTimes(1);
  });

  it('waits its turn behind the tab that leads, and takes over when that one leaves', async () => {
    const locks = createFakeLocks();
    const first = createChangeLeader(locks);
    const second = createChangeLeader(locks);
    const news = vi.fn();
    second.onLeadershipChange(news);
    await first.requestLeadership();
    expect(await second.requestLeadership()).toBe(false);
    expect(second.isLeader()).toBe(false);
    first.releaseLeadership();
    await vi.waitFor(() => expect(news.mock.calls).toEqual([[true]]));
    expect(first.isLeader()).toBe(false);
    expect(second.isLeader()).toBe(true);
    await expect(first.whenReleased()).resolves.toBeUndefined();
  });

  it('leaves the queue when it stops before its turn', async () => {
    const locks = createFakeLocks();
    const first = createChangeLeader(locks);
    const second = createChangeLeader(locks);
    await first.requestLeadership();
    await second.requestLeadership();
    second.releaseLeadership();
    await second.whenReleased();
    first.releaseLeadership();
    await first.whenReleased();
    expect(second.isLeader()).toBe(false);
  });

  it('gives the lock back at once when it was released before it got it', async () => {
    const leader = createChangeLeader(createFakeLocks());
    leader.releaseLeadership();
    await leader.requestLeadership();
    await expect(leader.whenReleased()).resolves.toBeUndefined();
  });

  it('leads alone where tabs cannot agree, or where the browser refuses the lock', async () => {
    const alone = createChangeLeader(undefined);
    expect(await alone.requestLeadership()).toBe(true);
    expect(alone.isLeader()).toBe(true);
    await alone.whenReleased();
    const refused = createChangeLeader({ request: () => Promise.reject(new Error('no')) });
    expect(await refused.requestLeadership()).toBe(true);
    expect(refused.isLeader()).toBe(true);
  });

  it('reads the locks of the browser when it has them', () => {
    const locks = createFakeLocks();
    vi.stubGlobal('navigator', { locks });
    expect(readTabLocks()).toBe(locks);
    vi.stubGlobal('navigator', {});
    expect(readTabLocks()).toBeUndefined();
  });
});
