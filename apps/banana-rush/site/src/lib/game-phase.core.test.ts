import { describe, expect, it } from 'vitest';
import type { BroadcastGame } from './game-broadcast.core';
import {
  describeGameBoard,
  describeGamePage,
  type GamePageFacts,
  isBidHeldBack,
  type RequestStatus,
} from './game-phase.core';

const HUGO = {
  id: 'p1',
  nickname: 'Hugo',
  avatar: 'chimp',
  stashBananas: 5,
  isHost: true,
  hasBid: false,
};
const ZOE = { ...HUGO, id: 'p2', nickname: 'Zoe', stashBananas: 40, isHost: false, hasBid: true };

const LOBBY: BroadcastGame = {
  joinCode: 'ABCD',
  status: 'lobby',
  maxPlayers: 4,
  freeSeats: 2,
  winningScore: 200,
  roundTimerSeconds: 30,
  crateBananas: 10,
  currentRound: 2,
  roundOpenedAt: null,
  players: [HUGO, ZOE],
  lastRound: null,
  rematchJoinCode: null,
  winnerIds: [],
  viewerId: 'p1',
  viewerBid: null,
};
const PLAYING: BroadcastGame = { ...LOBBY, status: 'playing' };
const FINISHED: BroadcastGame = { ...LOBBY, status: 'finished' };
const REMATCH: BroadcastGame = { ...FINISHED, rematchJoinCode: 'EFGH' };
const IDLE = { join: 'idle', closeRound: 'idle', rematch: 'idle', claimSeat: 'idle' } as const;
const ASKED_AGAIN = [
  ['idle', true],
  ['error', true],
  ['pending', false],
  ['success', false],
] as const satisfies readonly (readonly [RequestStatus, boolean])[];

function describePage(overrides: Partial<GamePageFacts>) {
  return describeGamePage({
    game: LOBBY,
    seat: { playerId: 'p1' },
    hasSeatAtRematch: false,
    secondsRemaining: null,
    isRecapOpen: false,
    requests: IDLE,
    ...overrides,
  });
}

// @FollowsBlueprint test-pure-unit
describe('describeGamePage', () => {
  it('has nothing to show or to ask before the game is read', () => {
    expect(describePage({ game: undefined, secondsRemaining: 0 })).toEqual({
      screen: 'unread',
      areYouSeated: false,
      isHost: false,
      isRoundToClose: false,
      isSeatToClaim: false,
      isPlayingAgain: false,
    });
  });

  it.each([
    ['lobby', LOBBY, false],
    ['board', PLAYING, false],
    ['scoreboard', FINISHED, false],
    ['recap', FINISHED, true],
  ] as const)('shows a seated player the %s', (screen, game, isRecapOpen) => {
    expect(describePage({ game, isRecapOpen }).screen).toBe(screen);
  });

  it.each([
    ['join', LOBBY],
    ['full', { ...LOBBY, freeSeats: 0 }],
    ['board', PLAYING],
    ['scoreboard', FINISHED],
  ] as const)('shows somebody without a seat the %s', (screen, game) => {
    expect(describePage({ game, seat: null }).screen).toBe(screen);
  });

  it('keeps the form while the reader is taking what may be the last seat', () => {
    const requests = { ...IDLE, join: 'pending' } as const;
    const game = { ...LOBBY, freeSeats: 0 };
    expect(describePage({ game, seat: null, requests }).screen).toBe('join');
  });

  it('reads who is seated and who hosts from the roster', () => {
    expect(describePage({})).toMatchObject({ areYouSeated: true, isHost: true });
    expect(describePage({ seat: { playerId: 'p2' } })).toMatchObject({
      areYouSeated: true,
      isHost: false,
    });
    expect(describePage({ seat: { playerId: 'gone' } })).toMatchObject({
      areYouSeated: false,
      isHost: false,
      screen: 'join',
    });
  });

  it.each(ASKED_AGAIN)('closes a round out of time when the request is %s: %s', (status, isDue) => {
    const requests = { ...IDLE, closeRound: status };
    const view = describePage({ game: PLAYING, secondsRemaining: 0, requests });
    expect(view.isRoundToClose).toBe(isDue);
  });

  it.each([
    ['seconds remain', { game: PLAYING, secondsRemaining: 5 }],
    ['the game has no timer', { game: PLAYING, secondsRemaining: null }],
    ['the game waits in the lobby', { game: LOBBY, secondsRemaining: 0 }],
    ['the game is over', { game: FINISHED, secondsRemaining: 0 }],
    ['the reader has no seat', { game: PLAYING, secondsRemaining: 0, seat: null }],
  ])('closes no round when %s', (_why, facts) => {
    expect(describePage(facts).isRoundToClose).toBe(false);
  });

  it.each(ASKED_AGAIN)('claims the next seat when the request is %s: %s', (status, isDue) => {
    const requests = { ...IDLE, claimSeat: status };
    expect(describePage({ game: REMATCH, requests }).isSeatToClaim).toBe(isDue);
  });

  it.each([
    ['no rematch is open', { game: FINISHED }],
    ['the reader has no seat to exchange', { game: REMATCH, seat: null }],
    ['the next seat is already held', { game: REMATCH, hasSeatAtRematch: true }],
  ])('claims no seat when %s', (_why, facts) => {
    expect(describePage(facts).isSeatToClaim).toBe(false);
  });

  it.each([
    ['nothing is asked', IDLE, false],
    ['the rematch is being opened', { ...IDLE, rematch: 'pending' }, true],
    ['the next seat is being claimed', { ...IDLE, claimSeat: 'pending' }, true],
  ] as const)('says whether the table plays again when %s', (_when, requests, isPlayingAgain) => {
    expect(describePage({ game: REMATCH, requests }).isPlayingAgain).toBe(isPlayingAgain);
  });
});

describe('describeGameBoard', () => {
  const lastRound = { roundNumber: 1, crateBefore: 10, crateAfter: 15, outcomes: [] };

  it('asks a seated player for a bid, and a spectator for none', () => {
    expect(describeGameBoard(PLAYING, true).isBidExpected).toBe(true);
    expect(describeGameBoard(PLAYING, false).isBidExpected).toBe(false);
    expect(describeGameBoard({ ...PLAYING, viewerBid: 10 }, true).isBidExpected).toBe(false);
  });

  it('shows the last round until the bid for the next is in', () => {
    expect(describeGameBoard(PLAYING, true).isRevealShowing).toBe(false);
    expect(describeGameBoard({ ...PLAYING, lastRound }, true).isRevealShowing).toBe(true);
    expect(describeGameBoard({ ...PLAYING, lastRound, viewerBid: 10 }, true).isRevealShowing).toBe(
      false,
    );
  });

  it('lists the largest stash first, marks you, and puts to sleep whoever has not bid', () => {
    expect(describeGameBoard(PLAYING, true).players).toEqual([
      { ...ZOE, isYou: false, isAsleep: false },
      { ...HUGO, isYou: true, isAsleep: true },
    ]);
  });
});

describe('isBidHeldBack', () => {
  const ready = { typedAmount: '25', isAmountValid: true, isSending: false };

  it('lets a valid amount go', () => {
    expect(isBidHeldBack(ready)).toBe(false);
  });

  it.each([
    ['nothing is typed', { typedAmount: '' }],
    ['the amount is refused', { isAmountValid: false }],
    ['a bid is on its way', { isSending: true }],
  ])('holds the button when %s', (_why, facts) => {
    expect(isBidHeldBack({ ...ready, ...facts })).toBe(true);
  });
});
