import type { ActionRecord } from '@domain/action.types';
import type { GameSettings } from '@domain/game-settings.types';
import { describe, expect, it } from 'vitest';
import { describeGameEvent, listRecordEvents } from './game-event.core';

const SETTINGS: GameSettings = {
  mode: 'rush',
  expansions: ['sea', 'cities'],
  dice: 'random',
  mapLayout: 'standard',
  mapSeed: 'seed',
  pointTarget: 13,
  friendlyBlocker: false,
  rushClockSeconds: 30,
  turnTimerSeconds: null,
  seatCount: 4,
};

function recordOf(action: ActionRecord['action']): ActionRecord {
  return {
    revision: 3,
    actor: { kind: 'clock' },
    action,
    outcome: null,
    at: '2026-12-20T10:00:00.000Z',
    revisionSeen: 2,
  };
}

// @FollowsBlueprint test-pure-unit
describe('describeGameEvent', () => {
  it('names the event with the mode and the expansions of the game', () => {
    expect(describeGameEvent('game_created', SETTINGS)).toStrictEqual({
      event: 'game_created',
      mode: 'rush',
      expansions: ['sea', 'cities'],
    });
  });
});

describe('listRecordEvents', () => {
  it('names the start, the takeover and the return of a seat by their records', () => {
    const named = [
      recordOf({ type: 'game-started', roster: [] }),
      recordOf({ type: 'seat-taken-over', seat: 1, reason: 'absent' }),
      recordOf({ type: 'seat-resumed', seat: 1 }),
    ].map((record) => listRecordEvents(record, 'live', SETTINGS).map((event) => event.event));
    expect(named).toStrictEqual([['game_started'], ['seat_taken_over_by_bot'], ['seat_resumed']]);
  });

  it('names the end of the game on the record that finishes it, and nothing for an ordinary move', () => {
    expect(listRecordEvents(recordOf({ type: 'end-turn' }), 'finished', SETTINGS)).toStrictEqual([
      { event: 'game_finished', mode: 'rush', expansions: ['sea', 'cities'] },
    ]);
    expect(listRecordEvents(recordOf({ type: 'end-turn' }), 'live', SETTINGS)).toStrictEqual([]);
  });
});
