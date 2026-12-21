import { describe, expect, it } from 'vitest';
import { changeSeat, makeMainPhase } from '../rules/game-fixture.test-utils';
import { actAt, makeRushGame, refusalAt, rollAt, secondsLater } from './rush-fixture.test-utils';
import { listRushVoters, prepareVoteDone } from './rush-vote.core';

const VOTE = { type: 'vote-done' } as const;

// @FollowsBlueprint test-pure-unit
describe('voting done', () => {
  it('records the vote and keeps the clock while a human seat has not voted', () => {
    const voted = actAt(actAt(makeRushGame(), 0, VOTE, secondsLater(3)), 2, VOTE, secondsLater(4));
    expect([voted.rush?.votedDone, voted.rush?.clock, voted.deadlines]).toEqual([
      [0, 2],
      { kind: 'running', nextRollAt: secondsLater(30) },
      [{ kind: 'rush-roll', at: secondsLater(30) }],
    ]);
  });

  it('brings the roll to now once every human seat voted, bots and taken over seats aside', () => {
    const live = changeSeat(
      changeSeat(makeRushGame(), 1, {
        controller: { kind: 'bot', profile: { level: 'casual', style: 'builder' } },
      }),
      3,
      { controller: { kind: 'taken-over', reason: 'absent', since: secondsLater(1) } },
    );
    const voted = actAt(actAt(live, 0, VOTE, secondsLater(3)), 2, VOTE, secondsLater(5));
    expect([voted.rush?.clock, voted.deadlines]).toEqual([
      { kind: 'running', nextRollAt: secondsLater(5) },
      [{ kind: 'rush-roll', at: secondsLater(5) }],
    ]);
  });

  it('counts only the human seats as voters, bots and taken over seats aside', () => {
    const seats = changeSeat(
      changeSeat(makeRushGame(), 1, {
        controller: { kind: 'bot', profile: { level: 'casual', style: 'builder' } },
      }),
      3,
      { controller: { kind: 'taken-over', reason: 'absent', since: secondsLater(1) } },
    ).seats;
    expect(listRushVoters(seats)).toEqual([0, 2]);
  });

  it('is refused twice in one interval, and open again after the roll', () => {
    const voted = actAt(makeRushGame(), 0, VOTE);
    expect(refusalAt(voted, 0, VOTE)).toBe('already-voted');
    expect(refusalAt(rollAt(voted, [2, 2], secondsLater(30)), 0, VOTE)).toBeNull();
  });

  it('is refused in a classic game and while the rush is paused', () => {
    const paused = rollAt(makeRushGame(), [3, 4], secondsLater(30));
    expect([
      prepareVoteDone(makeMainPhase(0), 0).refusal,
      refusalAt(makeMainPhase(0), 0, VOTE),
      refusalAt(paused, 0, VOTE),
    ]).toEqual(['wrong-phase', 'wrong-phase', 'wrong-phase']);
  });
});
