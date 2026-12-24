import { describe, expect, it } from 'vitest';
import { type OptimisticWrite, takeBackWrite } from './optimistic-write.core';
import { undoOwnChange } from './undo-own-change.core';

const addTen = (count: unknown) => Number(count) + 10;

function chain(...values: readonly unknown[]): OptimisticWrite[] {
  const writes = values.slice(1).map((written, position) => ({
    before: values[position],
    written,
    undo: undoOwnChange,
    replay: addTen,
    next: undefined,
  }));
  return writes.map((write, position) => Object.assign(write, { next: writes[position + 1] }));
}

// @FollowsBlueprint test-pure-unit
describe('takeBackWrite', () => {
  it('plays the later writes again from the state before the refused one', () => {
    const [first, second, third] = chain(0, 10, 20, 30);
    if (first === undefined || second === undefined) throw new Error('no write');

    expect(takeBackWrite(second, 30)).toBe(20);
    expect(third).toMatchObject({ before: 10, written: 20 });
    expect(takeBackWrite(first, 20)).toBe(10);
    expect(third).toMatchObject({ before: 0, written: 10 });
  });

  it('takes only its own change out of a state something else stored', () => {
    const [first, second] = chain(
      { lane: 1, start: 1 },
      { lane: 2, start: 1 },
      { lane: 2, start: 2 },
    );
    if (first === undefined) throw new Error('no write');

    expect(takeBackWrite(first, { lane: 2, start: 3 })).toEqual({ lane: 1, start: 3 });
    expect(second).toMatchObject({ before: { lane: 1, start: 1 }, written: { lane: 1, start: 2 } });
  });
});
