import { describe, expect, it } from 'vitest';
import { makeFixtureView } from './game-cache.test-utils';
import { selectActiveSeat } from './game-screen.core';
import { isTurnHandedToViewer } from './turn-pulse.core';

const ACTIVE = selectActiveSeat(makeFixtureView()) ?? 0;
const OTHER = ACTIVE === 0 ? 1 : 0;
const MINE = makeFixtureView({}, { kind: 'seat', seat: ACTIVE });
const BEFORE_MINE = {
  ...MINE,
  setup: MINE.setup === null ? null : { ...MINE.setup, order: MINE.setup.order.map(() => OTHER) },
};

// @FollowsBlueprint test-pure-unit
describe('isTurnHandedToViewer', () => {
  it('answers yes when the turn passes from another seat to the viewer', () => {
    expect(selectActiveSeat(BEFORE_MINE)).toBe(OTHER);
    expect(isTurnHandedToViewer(BEFORE_MINE, MINE)).toBe(true);
    expect(isTurnHandedToViewer(undefined, MINE)).toBe(true);
  });

  it('answers no while the turn stays with the viewer, so a pulse comes once per turn', () => {
    expect(isTurnHandedToViewer(MINE, MINE)).toBe(false);
  });

  it('answers no for another seat turn, a spectator and a missing view', () => {
    expect(
      isTurnHandedToViewer(undefined, makeFixtureView({}, { kind: 'seat', seat: OTHER })),
    ).toBe(false);
    expect(isTurnHandedToViewer(undefined, makeFixtureView({}, { kind: 'spectator' }))).toBe(false);
    expect(isTurnHandedToViewer(MINE, undefined)).toBe(false);
  });

  it('answers no to a spectator once no seat holds the turn', () => {
    const spectating = makeFixtureView({}, { kind: 'spectator' });
    const idle = { ...spectating, setup: null, turn: null };
    expect(selectActiveSeat(idle)).toBeNull();
    expect(isTurnHandedToViewer(undefined, idle)).toBe(false);
  });
});
