import type { Action, ActionRecord, ServerEvent } from '@domain/action.types';
import { describe, expect, it } from 'vitest';
import { projectLog } from './log-order.core';
import { selectNamedSeat } from './named-seat.core';

function makeRecord(action: Action | ServerEvent, revision = 3): ActionRecord {
  return {
    revision,
    revisionSeen: revision - 1,
    actor: { kind: 'seat', seat: 1 },
    action,
    outcome: null,
    at: '2026-12-20T10:00:00.000Z',
  };
}

// @FollowsBlueprint test-pure-unit
describe('selectNamedSeat', () => {
  it('names the player of an action, and nobody for what the clock did to the table', () => {
    expect(selectNamedSeat(makeRecord({ type: 'end-turn' }), [])).toBe(1);
    const rolled = makeRecord({ type: 'rush-rolled', interval: 2 });
    expect(selectNamedSeat({ ...rolled, actor: { kind: 'clock' } }, [])).toBeNull();
  });

  it('names the seat whose build window the clock closed', () => {
    const closed = makeRecord({ type: 'build-window-closed', seat: 2 });
    expect(selectNamedSeat({ ...closed, actor: { kind: 'clock' } }, [])).toBe(2);
  });

  it('names the seat whose offer expired, as long as the log holds the offer', () => {
    const offered = makeRecord(
      { type: 'offer-trade', give: { wood: 1 }, receive: { ore: 1 }, recipients: [0] },
      3,
    );
    const other: ActionRecord = {
      ...makeRecord({ type: 'end-turn' }, 4),
      actor: { kind: 'seat', seat: 3 },
    };
    const expired: ActionRecord = {
      ...makeRecord({ type: 'offer-expired', offer: 3 }, 5),
      actor: { kind: 'clock' },
    };
    expect(selectNamedSeat(expired, [other, offered, expired])).toBe(1);
    expect(projectLog([other, offered, expired], [])[0]?.seat).toBe(1);
    expect(selectNamedSeat(expired, [other, expired])).toBeNull();
  });
});
