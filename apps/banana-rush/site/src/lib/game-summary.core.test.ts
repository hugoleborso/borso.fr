import { describe, expect, it } from 'vitest';
import type { BroadcastGame } from './game-broadcast.core';
import {
  buildRoundStories,
  describeStashDelta,
  selectStoryTone,
  sortByStashDescending,
} from './game-summary.core';

function outcome(playerId: string, overrides: Record<string, number | boolean> = {}) {
  return {
    playerId,
    bid: 10,
    stashBefore: 10,
    stashAfter: 10,
    crateWon: 0,
    tariffPaid: 0,
    tariffReceived: 0,
    busted: false,
    ...overrides,
  };
}

function player(id: string, nickname: string, stashBananas = 10) {
  return { id, nickname, avatar: 'chimp', stashBananas, isHost: false, hasBid: false };
}

const game: BroadcastGame = {
  joinCode: 'ABCD',
  status: 'playing',
  maxPlayers: 4,
  freeSeats: 2,
  winningScore: 200,
  roundTimerSeconds: null,
  crateBananas: 10,
  currentRound: 2,
  roundOpenedAt: null,
  players: [player('p1', 'Hugo'), player('p2', 'Zoe')],
  lastRound: {
    roundNumber: 1,
    crateBefore: 10,
    crateAfter: 15,
    outcomes: [outcome('p1', { crateWon: 10, tariffPaid: 5, stashAfter: 15 }), outcome('p2')],
  },
  rematchJoinCode: null,
  winnerIds: [],
  viewerId: null,
  viewerBid: null,
};

// @FollowsBlueprint test-pure-unit
describe('buildRoundStories', () => {
  it('tells one story per player in the round', () => {
    expect(buildRoundStories(game).map((story) => story.nickname)).toEqual(['Hugo', 'Zoe']);
  });

  it('marks the player who took the crate', () => {
    expect(buildRoundStories(game).map((story) => story.wonTheCrate)).toEqual([true, false]);
  });

  it('tells no story while no round has resolved', () => {
    expect(buildRoundStories({ ...game, lastRound: null })).toEqual([]);
  });

  it('leaves out a result whose player is not at the table', () => {
    const orphaned = {
      ...game,
      lastRound: { roundNumber: 1, crateBefore: 10, crateAfter: 15, outcomes: [outcome('ghost')] },
    };
    expect(buildRoundStories(orphaned)).toEqual([]);
  });
});

describe('sortByStashDescending', () => {
  it('puts the largest stash first', () => {
    const ranked = sortByStashDescending([player('p1', 'Hugo', 5), player('p2', 'Zoe', 40)]);
    expect(ranked.map((entry) => entry.nickname)).toEqual(['Zoe', 'Hugo']);
  });
});

describe('the row tone', () => {
  it('colours a busted row with the alarm tone, whoever it belongs to', () => {
    expect(selectStoryTone(true, false)).toBe('bg-coral-soft');
    expect(selectStoryTone(true, true)).toBe('bg-coral-soft');
  });

  it('colours your own surviving row with the highlight tone', () => {
    expect(selectStoryTone(false, true)).toBe('bg-peel-soft');
  });

  it('colours everybody else with the plain tone', () => {
    expect(selectStoryTone(false, false)).toBe('bg-cream');
  });
});

describe('describeStashDelta', () => {
  const story = {
    playerId: 'p1',
    nickname: 'Hugo',
    avatar: 'chimp',
    bid: 30,
    stashBefore: 10,
    stashAfter: 18,
    crateWon: 10,
    tariffPaid: 2,
    tariffReceived: 0,
    busted: false,
    wonTheCrate: true,
  };

  it('reads what a round added', () => {
    expect(describeStashDelta(story)).toEqual({ label: '+8', tone: 'text-ink-soft' });
  });

  it('reads what a round took, as a negative number', () => {
    expect(describeStashDelta({ ...story, stashAfter: 0 })).toEqual({
      label: '-10',
      tone: 'text-coral',
    });
  });

  it('reads a round that moved nothing as zero', () => {
    expect(describeStashDelta({ ...story, stashAfter: 10 })).toEqual({
      label: '0',
      tone: 'text-ink-soft',
    });
  });
});
