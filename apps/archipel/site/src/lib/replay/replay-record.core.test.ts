import type { ActionRecord } from '@domain/action.types';
import { describe, expect, it } from 'vitest';
import { describeReplayRecord } from './replay-record.core';

const RECORDED_MOMENT = '2026-12-01T10:00:00.000Z';

function record(fields: Pick<ActionRecord, 'actor' | 'action' | 'outcome'>): ActionRecord {
  return { revision: 4, at: RECORDED_MOMENT, revisionSeen: 3, ...fields };
}

// @FollowsBlueprint test-pure-unit
describe('the line a replay shows for one record', () => {
  it('names the seat, the action and the dice of a roll', () => {
    expect(
      describeReplayRecord(
        record({
          actor: { kind: 'seat', seat: 1 },
          action: { type: 'roll' },
          outcome: { dice: [3, 4] },
        }),
      ),
    ).toStrictEqual({ revision: 4, seat: 1, label: 'roll', actionType: 'roll', dice: [3, 4] });
  });

  it('gives a clock event no seat and no action icon', () => {
    expect(
      describeReplayRecord(
        record({
          actor: { kind: 'clock' },
          action: { type: 'rush-rolled', interval: 30 },
          outcome: null,
        }),
      ),
    ).toStrictEqual({
      revision: 4,
      seat: null,
      label: 'rush-rolled',
      actionType: null,
      dice: null,
    });
  });

  it('labels an expansion action with the generic line but keeps its icon', () => {
    expect(
      describeReplayRecord(
        record({
          actor: { kind: 'bot', seat: 2 },
          action: { type: 'place-ship', edge: 1 },
          outcome: null,
        }),
      ),
    ).toMatchObject({ seat: 2, label: 'other', actionType: 'place-ship' });
  });

  it.each([
    { type: 'game-started', roster: [] },
    { type: 'seat-taken-over', seat: 0, reason: 'absent' },
    { type: 'seat-resumed', seat: 0 },
    { type: 'build-window-closed', seat: 0 },
    { type: 'offer-expired', offer: 1 },
  ] as const)('treats the server event $type as no player action', (action) => {
    expect(
      describeReplayRecord(record({ actor: { kind: 'clock' }, action, outcome: null })).actionType,
    ).toBeNull();
  });
});
