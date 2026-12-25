import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { composeEventId } from './memory-event-id.core';

const RANDOM_UUID = '11111111-2222-4333-8444-abcdefabcdef';
const NOON = new Date('2026-12-07T12:00:00Z');

// @FollowsBlueprint test-pure-unit
describe('composeEventId', () => {
  it('is a version 7 uuid that holds the instant, the rank and a random end', () => {
    const id = composeEventId(NOON, 0xabc_def, RANDOM_UUID);
    expect(z.uuidv7().parse(id)).toBe(id);
    expect(Number.parseInt(id.slice(0, 13).replace('-', ''), 16)).toBe(NOON.getTime());
    expect(id.slice(13)).toBe('-7abc-8def-abcdefabcdef');
  });

  it('sorts the events of one instant in the order they were written', () => {
    const ids = [0, 1, 15, 16, 4095, 4096, 70_000].map((sequence) =>
      composeEventId(NOON, sequence, RANDOM_UUID),
    );
    expect(ids.toSorted()).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('sorts a later instant after an earlier one, whatever their ranks', () => {
    const later = composeEventId(new Date(NOON.getTime() + 1), 0, RANDOM_UUID);
    expect(later > composeEventId(NOON, 500, RANDOM_UUID)).toBe(true);
  });

  it('keeps the shape of a uuid for an early date and past the last rank', () => {
    expect(composeEventId(new Date(1), 16 ** 6 + 2, RANDOM_UUID)).toBe(
      '00000000-0001-7000-8002-abcdefabcdef',
    );
  });
});
