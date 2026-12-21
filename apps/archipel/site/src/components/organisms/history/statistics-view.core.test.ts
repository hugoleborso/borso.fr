import { describe, expect, it } from 'vitest';
import { listExchangeRows, listPointsSeries, listReceivedRows } from './statistics-view.core';

const SEATS = [
  { seat: 1, kind: 'bot', nickname: '', colour: 'blue', botLevel: 'solid' },
  { seat: 0, kind: 'human', nickname: 'Léa', colour: 'red', botLevel: null },
] as const;

const TALLY = {
  seat: 0,
  received: { wood: 3, brick: 1, wheat: 0, wool: 2, ore: 4 },
  lostToBlocker: 2,
  lostToDiscard: 4,
  tradesWithPlayers: 1,
  tradesWithBank: 3,
} as const;

// @FollowsBlueprint test-pure-unit
describe('the rows the statistics screen draws', () => {
  it('lists the resources each seat received, in board order', () => {
    expect(listReceivedRows(SEATS, [TALLY])).toStrictEqual([
      {
        seat: 0,
        nickname: 'Léa',
        colour: 'red',
        botLevel: null,
        isBot: false,
        counts: { wood: 3, brick: 1, wheat: 0, wool: 2, ore: 4 },
      },
    ]);
  });

  it('marks the row of a bot seat', () => {
    expect(listReceivedRows(SEATS, [{ ...TALLY, seat: 1 }])[0]).toMatchObject({
      seat: 1,
      botLevel: 'solid',
      isBot: true,
    });
  });

  it('lists losses and trades, and falls back for a seat it does not know', () => {
    expect(listExchangeRows(SEATS, [{ ...TALLY, seat: 3 }])).toStrictEqual([
      {
        seat: 3,
        nickname: '',
        colour: 'white',
        botLevel: null,
        isBot: false,
        counts: { blocker: 2, discard: 4, players: 1, bank: 3 },
      },
    ]);
  });

  it('starts every points line at zero and orders the lines by seat', () => {
    expect(listPointsSeries(SEATS, [{ points: [2, 1] }, { points: [3] }])).toStrictEqual([
      { seat: 0, nickname: 'Léa', colour: 'red', botLevel: null, points: [0, 2, 3] },
      { seat: 1, nickname: '', colour: 'blue', botLevel: 'solid', points: [0, 1, 0] },
    ]);
  });
});
