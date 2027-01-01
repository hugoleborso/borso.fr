import { describe, expect, it } from 'vitest';
import { hasLaterChange, isReadAgain, isRolledBack } from './later-changes.core';

const change = (mutationId: number, status: string) => ({ mutationId, state: { status } });

// @FollowsBlueprint test-pure-unit
describe('hasLaterChange', () => {
  it.each([
    { name: 'a later one is on its way', all: [change(2, 'pending')], expected: true },
    { name: 'a later one was saved', all: [change(2, 'success')], expected: true },
    { name: 'the later one was refused', all: [change(2, 'error')], expected: false },
    {
      name: 'only itself and an earlier one are there',
      all: [change(0, 'success'), change(1, 'pending')],
      expected: false,
    },
  ])('answers $expected when $name', ({ all, expected }) => {
    expect(hasLaterChange(change(1, 'error'), all)).toBe(expected);
  });
});

describe('isRolledBack', () => {
  it.each([
    { data: ['a'], dataUpdateCount: 1, expected: true },
    { data: ['a'], dataUpdateCount: 2, expected: false },
    { data: undefined, dataUpdateCount: 1, expected: false },
  ])(
    'answers $expected for $data written $dataUpdateCount times, then twice',
    ({ expected, ...shown }) => {
      expect(isRolledBack(shown, { data: ['b'], dataUpdateCount: 2 })).toBe(expected);
    },
  );
});

describe('isReadAgain', () => {
  it.each([
    { changesInFlight: 0, areStale: [false], expected: true },
    { changesInFlight: 0, areStale: [false, true], expected: false },
    { changesInFlight: 1, areStale: [false], expected: false },
  ])(
    'answers $expected with $changesInFlight in flight and $areStale',
    ({ expected, ...facts }) => {
      expect(isReadAgain(facts)).toBe(expected);
    },
  );
});
