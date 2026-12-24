import { describe, expect, it } from 'vitest';
import { type QueryCacheAccess, writeOptimistically } from './optimistic-write.queries';
import { undoWholeValue } from './undo-own-change.core';

const KEY = ['status'] as const;

function createCache(initial: unknown) {
  const entry = {
    data: initial,
    state: { isInvalidated: false },
    invalidate: () => {
      entry.state.isInvalidated = true;
    },
  };
  const queryClient: QueryCacheAccess = {
    getQueryCache: () => ({ find: () => entry }),
    getQueryData: () => entry.data,
    setQueryData: (_queryKey, update) => {
      entry.data = typeof update === 'function' ? update(entry.data) : update;
      entry.state.isInvalidated = false;
    },
    resetQueries: async () => {
      entry.data = undefined;
    },
  };
  return { entry, write: (value: unknown) => writeOptimistically(queryClient, KEY, value) };
}

const addOne = (count: unknown) => Number(count) + 1;

// @FollowsBlueprint test-query-hook
describe('writeOptimistically', () => {
  it('ends on the first value when each write in a row is refused', () => {
    const { entry, write } = createCache('T0');
    const undos = ['T1', 'T2', 'T3'].map(write);

    for (const undo of undos) undo();

    expect(entry.data).toBe('T0');
  });

  it('ends on the last accepted value when the writes around it are refused', () => {
    const { entry, write } = createCache('T0');
    const undoFirst = write('T1');
    write('T2');
    const undoThird = write('T3');

    undoFirst();
    expect(entry.data).toBe('T3');
    undoThird();
    expect(entry.data).toBe('T2');
  });

  it('keeps a later write of the same value', () => {
    const { entry, write } = createCache({ lane: 'one', start: 0 });
    const undo = write({ lane: 'two', start: 0 });
    write({ lane: 'two', start: 4 });

    undo();

    expect(entry.data).toEqual({ lane: 'two', start: 4 });
  });

  it('plays a later change again from the state before the refused one', () => {
    const { entry, write } = createCache(3);
    const undos = [write(addOne), write(addOne), write(addOne)];

    undos[1]?.();
    expect(entry.data).toBe(5);
    undos[0]?.();
    expect(entry.data).toBe(4);
  });

  it('keeps what else was stored since the refused write', () => {
    const { entry, write } = createCache([{ id: 'amp' }]);
    const undos = [write([]), write([{ id: 'van' }])];
    entry.data = [{ id: 'van', name: 'Saved' }];

    undos[0]?.();
    expect(entry.data).toEqual([{ id: 'amp' }, { id: 'van', name: 'Saved' }]);
    undos[1]?.();
    expect(entry.data).toEqual([{ id: 'amp' }]);
  });

  it('keeps the first value when the second alone is refused', () => {
    const { entry, write } = createCache('T0');
    write('T1');

    write('T2')();

    expect(entry.data).toBe('T1');
  });

  it('puts back neither refused row when a row is added then deleted', () => {
    const { entry, write } = createCache([]);
    const undos = [write([{ id: 'amp' }]), write([])];

    for (const undo of undos) undo();

    expect(entry.data).toEqual([]);
  });

  it('empties an entry the refused write created and keeps a later one', () => {
    const { entry, write } = createCache(undefined);
    const undos = [write('T1'), write('T2')];

    undos[0]?.();
    expect(entry.data).toBe('T2');
    undos[1]?.();
    expect(entry.data).toBeUndefined();
  });

  it('keeps the staleness of the entry', () => {
    const { entry, write } = createCache('T0');
    entry.invalidate();

    write('T1')();

    expect(entry).toMatchObject({ data: 'T0', state: { isInvalidated: true } });
  });
});

describe('undoWholeValue', () => {
  it('keeps the whole list a later write sent', () => {
    expect(undoWholeValue(['a'], ['a', 'b'], ['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
    expect(undoWholeValue(['a'], ['a', 'b'], ['a', 'b'])).toEqual(['a']);
  });
});
