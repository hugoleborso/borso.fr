import type { Action, ActionType } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { PendingDecision, TradeOffer } from '@domain/game-state.types';
import { IllegalStateError } from '@domain/illegal-state.core';
import type { OwnHand, SeatPublicState, SeatView } from '@domain/views/seat-view.types';

export type ActionOf<TType extends ActionType> = Extract<Action, { readonly type: TType }>;

// @FollowsBlueprint core-decision
export function readOwnSeat(view: SeatView): SeatIndex {
  if (view.viewer.kind !== 'seat') throw new IllegalStateError('A bot reads a seat view only');
  return view.viewer.seat;
}

export function readOwnHand(view: SeatView): OwnHand {
  if (view.ownHand === null) throw new IllegalStateError('A bot reads a view with its own hand');
  return view.ownHand;
}

export function readOwnPublicState(view: SeatView): SeatPublicState {
  return readPublicState(view, readOwnSeat(view));
}

export function readPublicState(view: SeatView, seat: SeatIndex): SeatPublicState {
  const found = view.seats.find((current) => current.seat === seat);
  if (found === undefined) throw new IllegalStateError(`No seat ${seat} in the view`);
  return found;
}

export function findOwnDecision(view: SeatView): PendingDecision | undefined {
  const seat = readOwnSeat(view);
  return view.pending.find((decision) => decision.seat === seat);
}

export function listLegalOfType<TType extends ActionType>(
  view: SeatView,
  type: TType,
): ActionOf<TType>[] {
  return view.legalActions.filter((action): action is ActionOf<TType> => action.type === type);
}

export function canVoteDone(view: SeatView): boolean {
  return (
    view.phase === 'rush-live' &&
    view.rush !== null &&
    !view.rush.votedDone.includes(readOwnSeat(view))
  );
}

export function listOffersAwaitingOwnAnswer(view: SeatView): TradeOffer[] {
  const seat = readOwnSeat(view);
  return view.trades.filter(
    (offer) =>
      offer.recipients.includes(seat) && !offer.answers.some((entry) => entry.seat === seat),
  );
}

export function listOwnOffers(view: SeatView): TradeOffer[] {
  const seat = readOwnSeat(view);
  return view.trades.filter((offer) => offer.from === seat);
}

export function hasRolledJustNow(view: SeatView): boolean {
  const lastRoll = view.diceHistory.at(-1);
  return lastRoll !== undefined && lastRoll.revision === view.revision;
}
