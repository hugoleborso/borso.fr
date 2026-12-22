import { expect, it } from 'vitest';
import { createSnapshotReader } from './snapshot-reader.utils';

// @FollowsBlueprint test-pure-unit
it('hands back the same snapshot until one of its two sources changes', () => {
  const calls = { count: 0 };
  const readSnapshot = createSnapshotReader((first: string, second: string) => {
    calls.count += 1;
    return { text: `${first}${second}` };
  });
  const snapshot = readSnapshot('a', 'b');
  expect(snapshot).toEqual({ text: 'ab' });
  expect(readSnapshot('a', 'b')).toBe(snapshot);
  expect(readSnapshot('a', 'c')).toEqual({ text: 'ac' });
  expect(readSnapshot('d', 'c')).toEqual({ text: 'dc' });
  expect(calls.count).toBe(3);
});
