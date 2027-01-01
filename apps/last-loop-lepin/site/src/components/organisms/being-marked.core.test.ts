import { describe, expect, it } from 'vitest';
import { isAnyMarkLeaving, isPunchKeyHeld, isTileHeld, nameMarkedRows } from './being-marked.core';

const EDITION = 'lepin-2026';

// @FollowsBlueprint test-pure-unit
describe('nameMarkedRows', () => {
  it('names the punch of the runner at the finish', () => {
    expect(nameMarkedRows({ editionSlug: EDITION, stationId: null }, 'bob')).toEqual({
      punch: { editionSlug: EDITION, runnerSlug: 'bob' },
      passage: null,
    });
  });

  it('names the passage of the runner at a station', () => {
    expect(nameMarkedRows({ editionSlug: EDITION, stationId: 'col' }, 'bob')).toEqual({
      punch: null,
      passage: { editionSlug: EDITION, runnerSlug: 'bob', stationId: 'col' },
    });
  });

  it('names nothing while no runner is typed', () => {
    expect(nameMarkedRows({ editionSlug: EDITION, stationId: 'col' }, null)).toEqual({
      punch: null,
      passage: null,
    });
  });
});

describe('the waits of a runner', () => {
  it.each([
    [false, false, false],
    [true, false, true],
    [false, true, true],
  ])('reads a punch %s and a passage %s as leaving %s', (isPunching, isPassing, isLeaving) => {
    expect(isAnyMarkLeaving({ isPunching, isPassing })).toBe(isLeaving);
  });

  it.each([
    [false, false, false],
    [true, false, true],
    [false, true, true],
  ])(
    'holds a tile kept in place %s or being marked %s: %s',
    (isKeptInPlace, isBeingMarked, isHeld) => {
      expect(isTileHeld({ isKeptInPlace, isBeingMarked })).toBe(isHeld);
    },
  );

  it.each([
    [true, false, false],
    [false, false, true],
    [true, true, true],
  ])(
    'holds the key of a bib punchable %s and being marked %s: %s',
    (canPunch, isBeingMarked, isHeld) => {
      expect(isPunchKeyHeld({ canPunch, isBeingMarked })).toBe(isHeld);
    },
  );
});
