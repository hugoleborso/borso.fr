import { describe, expect, it } from 'vitest';
import { decideLobbyLeave } from './lobby-leave.core';

const atMinute = (minute: number) => new Date(Date.UTC(2026, 11, 21, 20, minute));

const TABLE = {
  hostSeat: 0,
  seats: [
    { seatIndex: 0, kind: 'human', claimedAt: atMinute(0) },
    { seatIndex: 3, kind: 'bot', claimedAt: atMinute(0) },
    { seatIndex: 2, kind: 'human', claimedAt: atMinute(5) },
    { seatIndex: 1, kind: 'human', claimedAt: atMinute(9) },
  ],
} as const;

// @FollowsBlueprint test-pure-unit
describe('what leaving a lobby does to the table', () => {
  it('only frees the seat of a guest', () => {
    expect(decideLobbyLeave(TABLE, 2)).toStrictEqual({ isClosing: false, heir: null });
  });

  it('hands the host to the human who claimed a seat first, never to a bot', () => {
    expect(decideLobbyLeave(TABLE, 0)).toStrictEqual({ isClosing: false, heir: 2 });
  });

  it('closes the lobby when the host was its last human, whatever bots sit there', () => {
    const alone = { hostSeat: 0, seats: TABLE.seats.slice(0, 2) };
    expect(decideLobbyLeave(alone, 0)).toStrictEqual({ isClosing: true, heir: null });
  });
});
