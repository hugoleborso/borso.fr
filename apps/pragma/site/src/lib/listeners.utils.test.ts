import { describe, expect, it, vi } from 'vitest';
import { createListeners, whenHeard } from './listeners.utils';

// @FollowsBlueprint test-pure-unit
describe('createListeners', () => {
  it('tells every listener, until one stops listening', () => {
    const listeners = createListeners<string>();
    const first = vi.fn();
    const second = vi.fn();
    const stopFirst = listeners.add(first);
    listeners.add(second);

    listeners.emit('one');
    stopFirst();
    listeners.emit('two');

    expect(first.mock.calls).toEqual([['one']]);
    expect(second.mock.calls).toEqual([['one'], ['two']]);
  });
});

describe('whenHeard', () => {
  it('resolves on the first event by default', async () => {
    const listeners = createListeners<number>();
    const heard = whenHeard(listeners);
    listeners.emit(1);
    await expect(heard).resolves.toBeUndefined();
  });

  it('waits for the expected event, then stops listening', async () => {
    const listeners = createListeners<number>();
    const isExpected = vi.fn((event: number) => event === 2);
    const heard = whenHeard(listeners, isExpected);

    listeners.emit(1);
    listeners.emit(2);
    listeners.emit(3);

    await heard;
    expect(isExpected.mock.calls).toEqual([[1], [2]]);
  });
});
