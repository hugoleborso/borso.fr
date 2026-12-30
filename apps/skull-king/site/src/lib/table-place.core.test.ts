import { describe, expect, it } from 'vitest';
import { describeMoveRefusal } from './table-place.core';

const PLACE = { currentRound: 9, phase: 'scoring' } as const;
const REFUSAL = new Error('refused');

// @FollowsBlueprint test-pure-unit
describe('describeMoveRefusal', () => {
  it('shows nothing before a move is refused', () => {
    expect(
      describeMoveRefusal({
        refusal: null,
        leftFrom: undefined,
        overtakenRefusal: null,
        game: PLACE,
      }),
    ).toEqual({ isOvertakenNow: false, shownRefusal: null });
  });

  it('shows a refusal while the table stands where the move left from', () => {
    expect(
      describeMoveRefusal({
        refusal: REFUSAL,
        leftFrom: PLACE,
        overtakenRefusal: null,
        game: PLACE,
      }),
    ).toEqual({ isOvertakenNow: false, shownRefusal: REFUSAL });
  });

  it.each([
    ['another round', { currentRound: 10, phase: 'scoring' }],
    ['another phase', { currentRound: 9, phase: 'bidding' }],
  ] as const)('sees a refusal overtaken by a table moved to %s', (_change, game) => {
    expect(
      describeMoveRefusal({ refusal: REFUSAL, leftFrom: PLACE, overtakenRefusal: null, game }),
    ).toMatchObject({ isOvertakenNow: true });
  });

  it.each([
    ['still elsewhere', { currentRound: 10, phase: 'bidding' }],
    ['back where it was', PLACE],
  ] as const)('keeps an overtaken refusal hidden with the table %s', (_where, game) => {
    expect(
      describeMoveRefusal({ refusal: REFUSAL, leftFrom: PLACE, overtakenRefusal: REFUSAL, game }),
    ).toEqual({ isOvertakenNow: false, shownRefusal: null });
  });

  it('shows the next refusal once the earlier one was overtaken', () => {
    const earlier = new Error('earlier');
    expect(
      describeMoveRefusal({
        refusal: REFUSAL,
        leftFrom: PLACE,
        overtakenRefusal: earlier,
        game: PLACE,
      }),
    ).toEqual({ isOvertakenNow: false, shownRefusal: REFUSAL });
  });

  it('overtakes nothing while a new move is on its way from a table that moved', () => {
    expect(
      describeMoveRefusal({
        refusal: null,
        leftFrom: PLACE,
        overtakenRefusal: REFUSAL,
        game: { currentRound: 10, phase: 'bidding' },
      }),
    ).toEqual({ isOvertakenNow: false, shownRefusal: null });
  });

  it('shows a refusal whose place of departure is unknown', () => {
    expect(
      describeMoveRefusal({
        refusal: REFUSAL,
        leftFrom: undefined,
        overtakenRefusal: null,
        game: PLACE,
      }),
    ).toEqual({ isOvertakenNow: false, shownRefusal: REFUSAL });
  });
});
