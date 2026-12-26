import type { RushState } from '@domain/rush/rush.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { describe, expect, it } from 'vitest';
import { makeFixtureView } from './game-cache.test-utils';
import { isClockUrgent, selectActiveDeadline, selectAwaySince } from './turn-clock.core';

const MOMENT = '2026-12-20T10:00:00.000Z';
const RUSH: RushState = {
  interval: 3,
  clock: { kind: 'running', nextRollAt: '2026-12-21T10:00:00.000Z' },
  votedDone: [],
  nextBlockerMover: 0,
};

// @FollowsBlueprint test-pure-unit
describe('selectActiveDeadline', () => {
  it('reads the turn timer, the build window or the end of an offer, not the others', () => {
    expect(
      selectActiveDeadline(
        makeFixtureView({ deadlines: [{ kind: 'bot-due', seat: 2, at: MOMENT }] }),
      ),
    ).toBeNull();
    expect(
      selectActiveDeadline(
        makeFixtureView({ deadlines: [{ kind: 'turn-timer', seat: 0, at: MOMENT }] }),
      ),
    ).toBe(MOMENT);
    expect(
      selectActiveDeadline(
        makeFixtureView({ deadlines: [{ kind: 'build-window', seat: 0, at: MOMENT }] }),
      ),
    ).toBe(MOMENT);
    expect(
      selectActiveDeadline(
        makeFixtureView({ deadlines: [{ kind: 'trade-expiry', offer: 1, at: MOMENT }] }),
      ),
    ).toBe(MOMENT);
  });

  it('counts down to the roll, never to the delay of a seat that owes a decision', () => {
    const delay = { kind: 'turn-timer', seat: 1, at: MOMENT } as const;
    const roll = { kind: 'rush-roll', at: '2026-12-21T10:00:30.000Z' } as const;
    expect(selectActiveDeadline(makeFixtureView({ rush: RUSH, deadlines: [delay, roll] }))).toBe(
      roll.at,
    );
    expect(selectActiveDeadline(makeFixtureView({ rush: RUSH, deadlines: [delay] }))).toBeNull();
    expect(selectActiveDeadline(makeFixtureView({ deadlines: [roll] }))).toBeNull();
  });
});

describe('selectAwaySince', () => {
  it('reads the moment a bot took the seat of the viewer, and none while the viewer plays', () => {
    const view = makeFixtureView();
    const takenOver = { kind: 'taken-over', reason: 'absent', since: MOMENT } as const;
    const takeOver = (taken: number): SeatView['seats'] =>
      view.seats.map((seat) => (seat.seat === taken ? { ...seat, controller: takenOver } : seat));
    expect(selectAwaySince({ ...view, seats: takeOver(0) })).toBe(MOMENT);
    expect(selectAwaySince({ ...view, seats: takeOver(1) })).toBeNull();
    const spectated = makeFixtureView({ seats: takeOver(0) }, { kind: 'spectator' });
    expect(selectAwaySince(spectated)).toBeNull();
  });
});

describe('isClockUrgent', () => {
  it.each([
    [null, false],
    [11, false],
    [10, false],
    [9, true],
    [0, true],
  ])('reads %s seconds left as urgent: %s', (seconds, isUrgent) => {
    expect(isClockUrgent(seconds)).toBe(isUrgent);
  });
});
