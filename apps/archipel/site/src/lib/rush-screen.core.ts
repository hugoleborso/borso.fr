import type { TradeOffer } from '@domain/game-state.types';
import { listRushVoters } from '@domain/rush/rush-vote.core';
import type { SeatView } from '@domain/views/seat-view.types';
import {
  type CornerAction,
  selectCornerAction,
  selectOwnSeat,
  type VoteTally,
} from './game-screen.core';
import { listShownCards, type ShownCard } from './log-entries.core';
import { isOfferCrowded } from './log-line.core';

// @FollowsBlueprint core-view-projection
export function countRushVotes(view: SeatView): VoteTally {
  const voters = listRushVoters(view.seats);
  const votes = voters.filter((seat) => view.rush?.votedDone.includes(seat) === true);
  return { votes: votes.length, voters: voters.length };
}

export function isRushPaused(view: SeatView): boolean {
  return view.rush?.clock.kind === 'paused';
}

export function selectRushCorner(view: SeatView): CornerAction | null {
  const { rush } = view;
  if (rush === null || view.phase === 'setup') return null;
  if (isRushPaused(view)) return { kind: 'paused' };
  const tally = countRushVotes(view);
  const vote = view.legalActions.find((action) => action.type === 'vote-done');
  if (vote !== undefined) return { kind: 'vote-done', action: vote, tally };
  const own = selectOwnSeat(view);
  return rush.votedDone.some((seat) => seat === own) ? { kind: 'voted', tally } : null;
}

export function selectMainAction(view: SeatView): CornerAction {
  if (selectOwnSeat(view) === null) return { kind: 'wait' };
  return selectRushCorner(view) ?? selectCornerAction(view);
}

export function listIncomingOffers(view: SeatView): TradeOffer[] {
  const own = selectOwnSeat(view);
  if (view.rush === null) return [];
  return view.trades.filter(
    (offer) =>
      offer.recipients.some((seat) => seat === own) &&
      !offer.answers.some((entry) => entry.seat === own),
  );
}

export function canAcceptOffer(view: SeatView, offer: TradeOffer): boolean {
  return view.legalActions.some(
    (action) =>
      action.type === 'answer-trade' &&
      action.offer === offer.id &&
      action.answer.kind === 'accept',
  );
}

export interface RushOfferFacts {
  readonly offer: TradeOffer;
  readonly offerCount: number;
  readonly isSending: boolean;
  readonly canAccept: boolean;
}

export interface RushOfferView {
  readonly given: readonly ShownCard[];
  readonly asked: readonly ShownCard[];
  readonly isCounted: boolean;
  readonly hasLongSide: boolean;
  readonly isAcceptHeld: boolean;
  readonly waitingCount: number | null;
}

const MOST_LARGE_KINDS_A_SIDE = 2;

export function describeRushOffer(facts: RushOfferFacts): RushOfferView {
  const given = listShownCards(facts.offer.give);
  const asked = listShownCards(facts.offer.receive);
  return {
    given,
    asked,
    isCounted: isOfferCrowded([...given, ...asked]),
    hasLongSide: Math.max(given.length, asked.length) > MOST_LARGE_KINDS_A_SIDE,
    isAcceptHeld: facts.isSending || !facts.canAccept,
    waitingCount: facts.offerCount > 1 ? facts.offerCount : null,
  };
}

export interface GameLength {
  readonly unit: 'turns' | 'rolls';
  readonly count: number;
}

export function measureGameLength(view: SeatView): GameLength {
  return view.rush === null
    ? { unit: 'turns', count: view.turn?.number ?? 0 }
    : { unit: 'rolls', count: view.rush.interval };
}

export function formatTally(tally: VoteTally): string {
  return `${tally.votes}/${tally.voters}`;
}

export function readCornerTally(corner: CornerAction): string | null {
  return 'tally' in corner ? formatTally(corner.tally) : null;
}
