import { describe, expect, it } from 'vitest';
import type { SeatRow } from './games.repository';
import { buildRematchSeats, refuseRematch } from './rematch.core';

const CLAIMED_AT = new Date('2026-12-20T10:00:00.000Z');

const HOST: SeatRow = {
  gameCode: 'ABCDE',
  seatIndex: 0,
  kind: 'human',
  playerId: null,
  tokenHash: 'hash-of-the-host',
  nickname: 'Ada',
  colour: 'red',
  botLevel: null,
  botStyle: null,
  readyAt: null,
  claimedAt: CLAIMED_AT,
};

const BOT: SeatRow = {
  ...HOST,
  seatIndex: 1,
  kind: 'bot',
  tokenHash: null,
  nickname: '',
  colour: 'blue',
  botLevel: 'expert',
  botStyle: 'cautious',
};

// @FollowsBlueprint test-pure-unit
describe('refuseRematch', () => {
  it('lets the host of a finished game start a rematch, and refuses anyone else or a running game', () => {
    expect(refuseRematch('finished', true)).toBeNull();
    expect(refuseRematch('finished', false)).toBe('not-host');
    expect(refuseRematch('live', true)).toBe('not-finished');
    expect(refuseRematch('lobby', true)).toBe('not-finished');
  });
});

describe('buildRematchSeats', () => {
  it('seats the same people and bots at the new table, each seat token and colour kept', () => {
    expect(buildRematchSeats([HOST, BOT], 'FGHIJ')).toStrictEqual([
      { ...HOST, gameCode: 'FGHIJ' },
      { ...BOT, gameCode: 'FGHIJ' },
    ]);
  });

  it('asks every player to say again that they are ready at the new table', () => {
    const ready = { ...HOST, readyAt: CLAIMED_AT };
    expect(buildRematchSeats([ready], 'FGHIJ')[0]?.readyAt).toBeNull();
  });
});
