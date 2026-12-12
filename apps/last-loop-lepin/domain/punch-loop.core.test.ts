import { describe, expect, it } from 'vitest';
import { hasPunchedLoop, selectPunchLoopIndex } from './punch-loop.core';

const TIMING = { startsAt: '2027-05-01T06:00:00.000Z', intervalMinutes: 60 };
const START_MS = Date.parse(TIMING.startsAt);
const MINUTE_MS = 60_000;

// @FollowsBlueprint test-pure-unit
describe('selectPunchLoopIndex', () => {
  it('books a punch before the start on the first loop', () => {
    expect(selectPunchLoopIndex(TIMING, START_MS - 5 * MINUTE_MS)).toBe(1);
    expect(selectPunchLoopIndex(TIMING, START_MS)).toBe(1);
  });

  it('books a punch on the loop running at that moment, whatever loop the runner last closed', () => {
    expect(selectPunchLoopIndex(TIMING, START_MS + 12 * MINUTE_MS)).toBe(1);
    expect(selectPunchLoopIndex(TIMING, START_MS + 60 * MINUTE_MS)).toBe(2);
    expect(selectPunchLoopIndex(TIMING, START_MS + 179 * MINUTE_MS)).toBe(3);
  });

  it('reads the start as a date or as the string a payload carries', () => {
    expect(
      selectPunchLoopIndex(
        { startsAt: new Date(TIMING.startsAt), intervalMinutes: 30 },
        START_MS + 45 * MINUTE_MS,
      ),
    ).toBe(2);
  });
});

describe('hasPunchedLoop', () => {
  it('reads a loop as punched once the runner or the team closed it or a later one', () => {
    expect(hasPunchedLoop(1, 1)).toBe(true);
    expect(hasPunchedLoop(2, 1)).toBe(true);
    expect(hasPunchedLoop(0, 1)).toBe(false);
  });
});
