import { describe, expect, it } from 'vitest';
import { describeWinner, listMomentLines } from './summary-view.core';

const SEATS = [
  { seat: 0, kind: 'human', nickname: 'Marc', colour: 'white', botLevel: null },
  { seat: 1, kind: 'bot', nickname: '', colour: 'red', botLevel: 'expert' },
] as const;

// @FollowsBlueprint test-pure-unit
describe('what the game summary shows', () => {
  it('names the seat of each key moment and drops a seat it does not know', () => {
    expect(
      listMomentLines(SEATS, [
        { revision: 40, turn: 18, seat: 1, kind: 'largest-army' },
        { revision: 90, turn: 33, seat: 4, kind: 'longest-road' },
      ]),
    ).toStrictEqual([
      {
        revision: 40,
        turn: 18,
        seat: 1,
        kind: 'largest-army',
        nickname: '',
        colour: 'red',
        botLevel: 'expert',
      },
    ]);
  });

  it('describes the winner with their final points, or nobody', () => {
    expect(describeWinner(SEATS, 0, [10, 6])).toStrictEqual({
      nickname: 'Marc',
      colour: 'white',
      botLevel: null,
      isBot: false,
      points: 10,
    });
    expect(describeWinner(SEATS, 1, [])).toMatchObject({
      botLevel: 'expert',
      isBot: true,
      points: 0,
    });
    expect(describeWinner(SEATS, null, [10, 6])).toBeNull();
  });
});
