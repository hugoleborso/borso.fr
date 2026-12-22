import { describe, expect, it } from 'vitest';
import type { SeatController } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import { reduceRecord } from '../reduce.core';
import {
  changeSeat,
  happen,
  makeLobby,
  makeMainPhase,
  makeRecord,
  MOMENT,
} from './game-fixture.test-utils';
import { prepareServerEvent } from './server-event.core';

const ROSTER: SeatController[] = [
  { kind: 'human' },
  { kind: 'human' },
  { kind: 'bot', profile: { level: 'expert', style: 'cautious' } },
  { kind: 'human' },
];

// @FollowsBlueprint test-pure-unit
describe('game-started', () => {
  it('seats the roster and opens setup from the first seat the server drew', () => {
    const started = happen(makeLobby(), { type: 'game-started', roster: ROSTER }, { firstSeat: 2 });
    expect([
      started.phase,
      started.seats.map((current) => current.controller),
      started.setup?.order,
    ]).toEqual(['setup', ROSTER, [2, 3, 0, 1, 1, 0, 3, 2]]);
  });

  it('refuses a roster that does not fill every seat, and a second start', () => {
    expect(
      prepareServerEvent(makeLobby(), { type: 'game-started', roster: ROSTER.slice(1) }).refusal,
    ).toBe('not-enough-seats');
    expect(
      prepareServerEvent(makeMainPhase(), { type: 'game-started', roster: ROSTER }).refusal,
    ).toBe('wrong-phase');
  });

  it('cannot start without the first seat drawn', () => {
    const lobby = makeLobby();
    expect(() =>
      reduceRecord(
        lobby,
        makeRecord(lobby, { kind: 'clock' }, { type: 'game-started', roster: ROSTER }),
      ),
    ).toThrow(new IllegalStateError('Record 1 lacks the outcome firstSeat'));
  });
});

describe('a takeover', () => {
  it('hands a seat to a bot since the moment it happened, and back on resume', () => {
    const taken = happen(makeMainPhase(), { type: 'seat-taken-over', seat: 1, reason: 'absent' });
    expect(taken.seats[1]?.controller).toEqual({
      kind: 'taken-over',
      reason: 'absent',
      since: MOMENT,
    });
    expect(happen(taken, { type: 'seat-resumed', seat: 1 }).seats[1]?.controller).toEqual({
      kind: 'human',
    });
  });

  it('refuses a seat the table lacks', () => {
    const main = makeMainPhase();
    expect(
      prepareServerEvent(main, { type: 'seat-taken-over', seat: 4, reason: 'turn-timer' }).refusal,
    ).toBe('seat-not-yours');
    expect(prepareServerEvent(main, { type: 'seat-resumed', seat: 4 }).refusal).toBe(
      'seat-not-yours',
    );
  });

  it('refuses to resume a seat nobody took over', () => {
    const main = changeSeat(makeMainPhase(), 1, { controller: { kind: 'human' } });
    expect(prepareServerEvent(main, { type: 'seat-resumed', seat: 1 }).refusal).toBe(
      'nothing-to-decide',
    );
  });
});
