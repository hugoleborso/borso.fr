import type { TradeOffer } from '@domain/game-state.types';
import type { RushPause } from '@domain/rush/rush.types';
import { listRushVoters } from '@domain/rush/rush-vote.core';
import type { SeatView } from '@domain/views/seat-view.types';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { type CornerAction, selectOwnSeat, type VoteTally } from './game-screen.core';

// @FollowsBlueprint core-view-projection
export function countRushVotes(view: SeatView): VoteTally {
  const voters = listRushVoters(view.seats);
  const votes = voters.filter((seat) => view.rush?.votedDone.includes(seat) === true);
  return { votes: votes.length, voters: voters.length };
}

export function selectRushPause(view: SeatView): RushPause | null {
  const clock = view.rush?.clock;
  return clock?.kind === 'paused' ? clock.reason : null;
}

export function selectRushCorner(view: SeatView): CornerAction | null {
  const { rush } = view;
  if (rush === null || view.phase === 'setup') return null;
  if (selectRushPause(view) !== null) return { kind: 'paused' };
  const tally = countRushVotes(view);
  const vote = view.legalActions.find((action) => action.type === 'vote-done');
  if (vote !== undefined) return { kind: 'vote-done', action: vote, tally };
  const own = selectOwnSeat(view);
  return rush.votedDone.some((seat) => seat === own) ? { kind: 'voted', tally } : null;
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

const PAUSE_CONCEPTS: Readonly<Record<RushPause, IconConcept>> = {
  seven: 'marker.blocker',
  knight: 'development-card.knight',
  defender: 'marker.defender',
  'roll-decisions': 'ui.waiting',
};

export function selectPauseConcept(pause: RushPause): IconConcept {
  return PAUSE_CONCEPTS[pause];
}

export function readCornerTally(corner: CornerAction): string | null {
  return 'tally' in corner ? formatTally(corner.tally) : null;
}
