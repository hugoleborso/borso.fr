import { describe, expect, it } from 'vitest';
import { listConnectedSeats, selectConnectionViewer, selectLeavingSeat } from './presence.core';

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
