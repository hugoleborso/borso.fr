import { describe, expect, it } from 'vitest';
import { describeGroupChoice, describeWinner, listMomentLines } from './summary-view.core';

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

describe('the group a finished game offers', () => {
  it('offers to make one, and opens the form once asked', () => {
    const answer = { groupOffer: 'make', groupId: 'g1' } as const;
    const offered = { canMakeGroup: true, isGroupFormShown: false, openGroupId: null };
    expect(describeGroupChoice(answer, false)).toStrictEqual(offered);
    expect(describeGroupChoice(answer, true)).toStrictEqual({ ...offered, isGroupFormShown: true });
  });

  it('opens the one the game was kept in', () => {
    expect(describeGroupChoice({ groupOffer: 'open', groupId: 'g1' }, true)).toStrictEqual({
      canMakeGroup: false,
      isGroupFormShown: false,
      openGroupId: 'g1',
    });
  });

  it('offers nothing without an offer, nor before the game is read', () => {
    const nothing = { canMakeGroup: false, isGroupFormShown: false, openGroupId: null };
    expect(describeGroupChoice({ groupOffer: null, groupId: 'g1' }, true)).toStrictEqual(nothing);
    expect(describeGroupChoice(undefined, true)).toStrictEqual(nothing);
  });
});
