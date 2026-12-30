import { NO_TIME_LEFT } from '@domain/round-clock.core';
import type { BroadcastGame, BroadcastPlayer } from './game-broadcast.core';
import { NO_FREE_SEATS, sortByStashDescending } from './game-summary.core';
import type { Seat } from './player-session.core';

type GameStatus = BroadcastGame['status'];

function isRoundOver(secondsRemaining: number | null, status: GameStatus | null): boolean {
  if (status !== 'playing') return false;
  return secondsRemaining === NO_TIME_LEFT;
}

export type RequestStatus = 'idle' | 'pending' | 'error' | 'success';

function isToAsk(status: RequestStatus): boolean {
  return status === 'idle' || status === 'error';
}

export interface GamePageFacts {
  readonly game: BroadcastGame | undefined;
  readonly seat: Pick<Seat, 'playerId'> | null;
  readonly hasSeatAtRematch: boolean;
  readonly secondsRemaining: number | null;
  readonly isRecapOpen: boolean;
  readonly requests: Readonly<
    Record<'join' | 'closeRound' | 'rematch' | 'claimSeat', RequestStatus>
  >;
}

export type GameScreen = 'unread' | 'full' | 'join' | 'lobby' | 'board' | 'recap' | 'scoreboard';

export interface GamePageView {
  readonly screen: GameScreen;
  readonly areYouSeated: boolean;
  readonly isHost: boolean;
  readonly isRoundToClose: boolean;
  readonly isSeatToClaim: boolean;
  readonly isPlayingAgain: boolean;
}

function selectScreen(facts: GamePageFacts, areYouSeated: boolean): GameScreen {
  const { game } = facts;
  if (game === undefined) return 'unread';
  if (game.status === 'playing') return 'board';
  if (game.status === 'finished') return facts.isRecapOpen ? 'recap' : 'scoreboard';
  if (areYouSeated) return 'lobby';
  const isTurnedAway = game.freeSeats === NO_FREE_SEATS && facts.requests.join !== 'pending';
  return isTurnedAway ? 'full' : 'join';
}

// @FollowsBlueprint core-view-projection
export function describeGamePage(facts: GamePageFacts): GamePageView {
  const { game, seat, requests } = facts;
  const you = game?.players.find((player) => player.id === seat?.playerId);
  const areYouSeated = you !== undefined;
  const isRematchOpen = (game?.rematchJoinCode ?? null) !== null;
  return {
    screen: selectScreen(facts, areYouSeated),
    areYouSeated,
    isHost: you?.isHost ?? false,
    isRoundToClose:
      isRoundOver(facts.secondsRemaining, game?.status ?? null) &&
      seat !== null &&
      isToAsk(requests.closeRound),
    isSeatToClaim:
      isRematchOpen && seat !== null && !facts.hasSeatAtRematch && isToAsk(requests.claimSeat),
    isPlayingAgain: requests.rematch === 'pending' || requests.claimSeat === 'pending',
  };
}

export interface SeatedPlayerView extends BroadcastPlayer {
  readonly isYou: boolean;
  readonly isAsleep: boolean;
}

export interface GameBoardView {
  readonly isBidExpected: boolean;
  readonly isRevealShowing: boolean;
  readonly players: readonly SeatedPlayerView[];
}

export function describeGameBoard(game: BroadcastGame, areYouSeated: boolean): GameBoardView {
  const isBidToCome = game.viewerBid === null;
  return {
    isBidExpected: areYouSeated && isBidToCome,
    isRevealShowing: game.lastRound !== null && isBidToCome,
    players: sortByStashDescending(game.players).map((player) => ({
      ...player,
      isYou: player.id === game.viewerId,
      isAsleep: !player.hasBid,
    })),
  };
}

export interface BidPadFacts {
  readonly typedAmount: string;
  readonly isAmountValid: boolean;
  readonly isSending: boolean;
}

export function isBidHeldBack(facts: BidPadFacts): boolean {
  return facts.isSending || !facts.isAmountValid || facts.typedAmount === '';
}
