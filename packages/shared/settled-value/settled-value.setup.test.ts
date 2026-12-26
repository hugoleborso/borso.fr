import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSettledValue } from './settled-value.setup';

const DELAY_MS = 400;

describe('createSettledValue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('settles on the last value once the typing has stopped for the delay', () => {
    const query = createSettledValue('', DELAY_MS);
    const onSettled = vi.fn();
    query.subscribe(onSettled);
    query.settleLater('Bohe');
    vi.advanceTimersByTime(DELAY_MS - 1);
    query.settleLater('Bohemian');
    vi.advanceTimersByTime(DELAY_MS - 1);
    expect(query.read()).toBe('');
    expect(onSettled).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(query.read()).toBe('Bohemian');
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('settles at once and drops the value that was waiting', () => {
    const query = createSettledValue('', DELAY_MS);
    const onSettled = vi.fn();
    query.subscribe(onSettled);
    query.settleLater('Bohemian');
    query.settleNow('');
    vi.advanceTimersByTime(DELAY_MS);
    expect(query.read()).toBe('');
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('drops the value that was waiting once its last reader has left', () => {
    const query = createSettledValue('', DELAY_MS);
    const onSettled = vi.fn();
    const leave = query.subscribe(onSettled);
    query.settleLater('Bohemian');
    leave();
    expect(vi.getTimerCount()).toBe(0);
    query.settleNow('Queen');
    expect(onSettled).not.toHaveBeenCalled();
  });

  it('keeps the value that is waiting while another reader stays', () => {
    const query = createSettledValue('', DELAY_MS);
    const leave = query.subscribe(vi.fn());
    query.subscribe(vi.fn());
    query.settleLater('Bohemian');
    leave();
    vi.advanceTimersByTime(DELAY_MS);
    expect(query.read()).toBe('Bohemian');
  });
});
