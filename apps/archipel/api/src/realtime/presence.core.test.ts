import type { ActionRecord } from '@domain/action.types';
import { describe, expect, it } from 'vitest';
import {
  countSpectators,
  listConnectedSeats,
  listUnconnectedAbsences,
  selectAbsentTakeover,
  selectConnectionViewer,
  selectLeavingSeat,
  selectNextHost,
  type TableFacts,
} from './presence.core';

const TABLE: TableFacts = {
  status: 'lobby',
  hostSeat: 0,
  seats: [
    { seatIndex: 0, kind: 'human', claimedAt: new Date('2026-12-20T10:00:00.000Z') },
    { seatIndex: 1, kind: 'bot', claimedAt: new Date('2026-12-20T09:00:00.000Z') },
    { seatIndex: 2, kind: 'human', claimedAt: new Date('2026-12-20T10:02:00.000Z') },
    { seatIndex: 4, kind: 'human', claimedAt: new Date('2026-12-20T10:01:00.000Z') },
    { seatIndex: 3, kind: 'human', claimedAt: new Date('2026-12-20T10:01:00.000Z') },
  ],
};

// @FollowsBlueprint test-pure-unit
describe('listConnectedSeats', () => {
  it('lists each connected seat once, in seat order, without spectators', () => {
    expect(
      listConnectedSeats([
        { seatIndex: 2 },
        { seatIndex: null },
        { seatIndex: 0 },
        { seatIndex: 2 },
        { seatIndex: 10 },
      ]),
    ).toStrictEqual([0, 2, 10]);
  });
});

describe('listUnconnectedAbsences', () => {
  it('keeps the open absences of seats with no open connection now, since given as a date string', () => {
    const since = new Date('2026-12-20T10:00:00.000Z');
    expect(
      listUnconnectedAbsences(
        [
          { seatIndex: 1, since },
          { seatIndex: 2, since },
        ],
        [{ seatIndex: 2 }, { seatIndex: null }],
      ),
    ).toStrictEqual([{ seat: 1, since: '2026-12-20T10:00:00.000Z' }]);
  });
});

describe('countSpectators', () => {
  it('counts the open connections that hold no seat', () => {
    expect(countSpectators([{ seatIndex: 2 }, { seatIndex: null }, { seatIndex: null }])).toBe(2);
    expect(countSpectators([])).toBe(0);
  });
});

describe('selectConnectionViewer', () => {
  it('reads a connection with a seat as that seat and one without as a spectator', () => {
    expect(selectConnectionViewer(3)).toStrictEqual({ kind: 'seat', seat: 3 });
    expect(selectConnectionViewer(null)).toStrictEqual({ kind: 'spectator' });
  });
});

describe('selectLeavingSeat', () => {
  it('names the seat whose last connection to a live game closed', () => {
    expect(selectLeavingSeat('live', 1, [{ seatIndex: 2 }, { seatIndex: null }])).toBe(1);
  });

  it('names no seat while another connection of the seat stays open', () => {
    expect(selectLeavingSeat('live', 1, [{ seatIndex: 1 }])).toBeNull();
    expect(selectLeavingSeat('live', 1, [{ seatIndex: 1 }, { seatIndex: 2 }])).toBeNull();
  });

  it('names no seat outside a live game or for a spectator', () => {
    expect(selectLeavingSeat('lobby', 1, [])).toBeNull();
    expect(selectLeavingSeat('finished', 1, [])).toBeNull();
    expect(selectLeavingSeat(null, 1, [])).toBeNull();
    expect(selectLeavingSeat('live', null, [])).toBeNull();
  });
});

describe('selectNextHost', () => {
  it('hands the host to the oldest human still connected when the host leaves', () => {
    expect(selectNextHost(TABLE, 0, [{ seatIndex: 2 }, { seatIndex: 4 }, { seatIndex: 3 }])).toBe(
      3,
    );
    expect(selectNextHost(TABLE, 0, [{ seatIndex: 2 }, { seatIndex: null }])).toBe(2);
  });

  it('keeps the host when another seat leaves, when the host is still connected, or when no human is', () => {
    expect(selectNextHost(TABLE, 2, [{ seatIndex: 3 }])).toBeNull();
    expect(selectNextHost(TABLE, null, [{ seatIndex: 3 }])).toBeNull();
    expect(selectNextHost(TABLE, 0, [{ seatIndex: 0 }, { seatIndex: 3 }])).toBeNull();
    expect(selectNextHost(TABLE, 0, [{ seatIndex: 1 }, { seatIndex: null }])).toBeNull();
  });
});

describe('selectAbsentTakeover', () => {
  const occurredAt = '2026-12-20T10:00:00.000Z';
  const recordOf = (action: ActionRecord['action']): ActionRecord => ({
    revision: 4,
    actor: { kind: 'clock' },
    action,
    outcome: null,
    at: occurredAt,
    revisionSeen: 3,
  });

  it('names the seat a bot took over for absence, and nothing for a turn timer or another record', () => {
    expect(
      selectAbsentTakeover(recordOf({ type: 'seat-taken-over', seat: 2, reason: 'absent' })),
    ).toBe(2);
    expect(
      selectAbsentTakeover(recordOf({ type: 'seat-taken-over', seat: 2, reason: 'turn-timer' })),
    ).toBeNull();
    expect(selectAbsentTakeover(recordOf({ type: 'seat-resumed', seat: 2 }))).toBeNull();
    expect(selectAbsentTakeover(undefined)).toBeNull();
  });
});
