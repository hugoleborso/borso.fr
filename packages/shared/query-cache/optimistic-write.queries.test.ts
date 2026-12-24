import { describe, expect, it } from 'vitest';
import { type QueryCacheAccess, writeOptimistically } from './optimistic-write.queries';

const KEY = ['status'] as const;

function createCache(initial: unknown) {
  const entry = {
    data: initial,
    state: { isInvalidated: false, dataUpdateCount: 0 },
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
      entry.state.dataUpdateCount += 1;
    },
    resetQueries: async () => {
      entry.data = undefined;
    },
  };
  return { entry, write: (value: unknown) => writeOptimistically(queryClient, KEY, value) };
}

const addOne = (count: unknown) => Number(count) + 1;

const setAmp = (change: object) => (rows: unknown) =>
  Array.isArray(rows)
    ? rows.map((row: object) => ('status' in row ? { ...row, ...change } : row))
    : rows;

const add = (added: number) => (list: unknown) => (Array.isArray(list) ? [...list, added] : list);

const shift = (difference: number) => (count: unknown) => Math.max(0, Number(count) + difference);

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

  it('keeps an answer stored between the refused write and a later one', () => {
    const { entry, write } = createCache([{ id: 'amp', status: 'todo' }, { id: 'temporary' }]);
    const undo = write(setAmp({ status: 'doing' }));
    write((rows: unknown) =>
      Array.isArray(rows)
        ? rows.map((row: object) => ('status' in row ? row : { id: 'van' }))
        : rows,
    );
    write(setAmp({ title: 'Sell' }));

    undo();

    expect(entry.data).toEqual([{ id: 'amp', status: 'todo', title: 'Sell' }, { id: 'van' }]);
  });

  it('keeps a list read between the refused write and a later one', () => {
    const { entry, write } = createCache([1]);
    const undo = write(add(2));
    entry.data = [1, 9];
    entry.state.dataUpdateCount += 1;
    write(add(3));

    undo();

    expect(entry.data).toEqual([1, 9, 3]);
  });

  it('keeps a value read that equals the refused prediction', () => {
    const { entry, write } = createCache('T0');
    const undo = write('T1');
    entry.state.dataUpdateCount += 1;

    undo();

    expect(entry.data).toBe('T1');
  });

  it('never lets a floor add what no write added', () => {
    const { entry, write } = createCache(0);
    const undos = [write(shift(1)), write(shift(-1))];

    for (const undo of undos) undo();

    expect(entry.data).toBe(0);
  });

  it('keeps the staleness of the entry', () => {
    const { entry, write } = createCache('T0');
    entry.invalidate();

    write('T1')();

    expect(entry).toMatchObject({ data: 'T0', state: { isInvalidated: true } });
  });
});
