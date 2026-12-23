import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPlaybackStore, selectNextSpeed } from './replay-playback.store';

// @FollowsBlueprint test-pure-unit
describe('the playback a replay screen subscribes to', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('steps one record per beat while playing and stops at the last record', () => {
    const store = createPlaybackStore(3, 1);
    const unsubscribe = store.subscribe(() => undefined);
    store.play();
    vi.advanceTimersByTime(700);
    expect(store.read()).toStrictEqual({ applied: 2, isPlaying: true, speed: 1 });
    vi.advanceTimersByTime(5000);
    expect(store.read()).toStrictEqual({ applied: 3, isPlaying: false, speed: 1 });
    unsubscribe();
  });

  it('starts again from the first record when played at the end', () => {
    const store = createPlaybackStore(3, 3);
    store.play();
    expect(store.read().applied).toBe(0);
    store.pause();
    vi.advanceTimersByTime(5000);
    expect(store.read()).toStrictEqual({ applied: 0, isPlaying: false, speed: 1 });
  });

  it('plays faster after a speed change and stops when nobody listens', () => {
    const store = createPlaybackStore(10, 0);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.play();
    store.cycleSpeed();
    vi.advanceTimersByTime(350);
    expect(store.read()).toMatchObject({ applied: 1, speed: 2 });
    unsubscribe();
    vi.advanceTimersByTime(5000);
    expect(store.read().applied).toBe(1);
    expect(listener).toHaveBeenCalled();
  });

  it('changes speed while paused without starting', () => {
    const store = createPlaybackStore(10, 0);
    store.cycleSpeed();
    vi.advanceTimersByTime(5000);
    expect(store.read()).toStrictEqual({ applied: 0, isPlaying: false, speed: 2 });
  });

  it('keeps a seek inside the log', () => {
    const store = createPlaybackStore(10, 0);
    store.seek(14.2);
    expect(store.read().applied).toBe(10);
    store.seek(-3);
    expect(store.read().applied).toBe(0);
  });

  it('cycles through the speeds', () => {
    expect([selectNextSpeed(1), selectNextSpeed(2), selectNextSpeed(4)]).toStrictEqual([2, 4, 1]);
  });
});
