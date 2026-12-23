import type { Action } from '@domain/action.types';
import { type HandCardCounts, RESOURCES, type Resource } from '@domain/board/board.types';
import type { BotStyle, SeatIndex } from '@domain/game-settings.types';
import type { TradeAnswer, TradeOffer } from '@domain/game-state.types';
import { BUILD_COSTS, type Purchase } from '@domain/rules/build-cost.core';
import { countCards, readCount } from '@domain/rules/hand.core';
import type { TradeTerms } from '@domain/rules/trade.core';
import type { SeatView } from '@domain/views/seat-view.types';
import { projectAction, readPosition } from './bot-position.core';
import { STYLE_WEIGHTS } from './bot-styles.core';
import {
  hasRolledJustNow,
  listLegalOfType,
  listOwnOffers,
  readOwnHand,
  readOwnSeat,
} from './bot-view.core';
import { scoreGreedyValue } from './greedy-value.core';

export const TRADE_MARGINS: Readonly<Record<BotStyle, number>> = {
  merchant: 0.25,
  builder: 0.5,
  cautious: 1.0,
};

export const POINTS_FROM_TARGET_NEVER_HELPED = 2;

const PROPOSAL_TARGETS: readonly Purchase[] = ['city', 'settlement', 'development-card'];

// @FollowsBlueprint core-decision
export function selectListedAnswer(
  view: SeatView,
  offer: TradeOffer,
  answer: TradeAnswer['kind'],
): Action | null {
  const listed = listLegalOfType(view, 'answer-trade');
  const wanted = listed.find(
    (action) => action.offer === offer.id && action.answer.kind === answer,
  );
  return wanted ?? listed.find((action) => action.offer === offer.id) ?? null;
}

export function answerByCount(offer: TradeOffer): TradeAnswer['kind'] {
  return countCards(offer.give) >= countCards(offer.receive) ? 'accept' : 'refuse';
}

function isSeatNearTarget(view: SeatView, seat: SeatIndex): boolean {
  const partner = view.seats.find((current) => current.seat === seat);
  const points = partner?.publicVictoryPoints ?? 0;
  return points + POINTS_FROM_TARGET_NEVER_HELPED >= view.settings.pointTarget;
}

export function isNearTarget(view: SeatView, offer: TradeOffer): boolean {
  return isSeatNearTarget(view, offer.from);
}

export function answerByValue(
  view: SeatView,
  offer: TradeTerms,
  style: BotStyle,
): TradeAnswer['kind'] {
  const weights = STYLE_WEIGHTS[style];
  const position = readPosition(view);
  const traded = projectAction(
    view,
    position,
    { type: 'trade-with-bank', give: offer.receive, receive: offer.give },
    weights,
  );
  const gainedValue = scoreGreedyValue(traded, weights) - scoreGreedyValue(position, weights);
  // Stryker disable next-line EqualityOperator: equivalent mutant, since a gain exactly equal to the margin is a tie no position reaches
  return gainedValue > TRADE_MARGINS[style] ? 'accept' : 'refuse';
}

function isWorthConfirming(
  view: SeatView,
  offer: TradeOffer,
  partner: SeatIndex,
  style: BotStyle,
): boolean {
  if (isSeatNearTarget(view, partner)) return false;
  const answer = offer.answers.find((entry) => entry.seat === partner)?.answer;
  if (answer?.kind !== 'counter') return true;
  return answerByValue(view, answer, style) === 'accept';
}

export function settleOwnOffers(view: SeatView, style: BotStyle): Action | null {
  const offers = listOwnOffers(view);
  const confirmed = listLegalOfType(view, 'confirm-trade').find((action) =>
    offers.some(
      (offer) => offer.id === action.offer && isWorthConfirming(view, offer, action.partner, style),
    ),
  );
  if (confirmed !== undefined) return confirmed;
  const closed = offers.find((offer) => offer.answers.length === offer.recipients.length);
  return (
    listLegalOfType(view, 'withdraw-trade').find((action) => action.offer === closed?.id) ?? null
  );
}

function isOwingCards(view: SeatView, seat: SeatIndex): boolean {
  return view.pending.some(
    (decision) =>
      (decision.kind === 'take-cards' && decision.from === seat) ||
      (decision.kind === 'give-commodity' && decision.to === seat),
  );
}

function canOffer(view: SeatView): boolean {
  const seat = readOwnSeat(view);
  if (isOwingCards(view, seat)) return false;
  // Stryker disable next-line OptionalChaining: equivalent mutant, since a main phase always has a turn
  const isOwnTurn = view.phase === 'main' && view.turn?.seat === seat;
  return (isOwnTurn || view.phase === 'rush-live') && listOwnOffers(view).length === 0;
}

function measureSpare(hand: HandCardCounts, cost: HandCardCounts, resource: Resource): number {
  return readCount(hand, resource) - readCount(cost, resource);
}

function findMissingCard(hand: HandCardCounts, cost: HandCardCounts): Resource | undefined {
  const shortfall = RESOURCES.reduce(
    (total, resource) => total + Math.max(0, -measureSpare(hand, cost, resource)),
    0,
  );
  return shortfall === 1
    ? RESOURCES.find((resource) => measureSpare(hand, cost, resource) < 0)
    : undefined;
}

function findSurplusCard(hand: HandCardCounts, cost: HandCardCounts): Resource | undefined {
  return RESOURCES.filter((resource) => measureSpare(hand, cost, resource) > 0).toSorted(
    (left, right) => measureSpare(hand, cost, right) - measureSpare(hand, cost, left),
  )[0];
}

export function proposeOneOffer(view: SeatView): Action | null {
  if (!canOffer(view) || !hasRolledJustNow(view)) return null;
  const seat = readOwnSeat(view);
  const hand = readOwnHand(view).hand;
  const recipients = view.seats
    .map((current) => current.seat)
    .filter((other) => other !== seat && !isSeatNearTarget(view, other));
  if (recipients.length === 0) return null;
  return PROPOSAL_TARGETS.reduce<Action | null>((proposal, target) => {
    if (proposal !== null) return proposal;
    const cost = BUILD_COSTS[target];
    const missing = findMissingCard(hand, cost);
    const surplus = findSurplusCard(hand, cost);
    if (missing === undefined || surplus === undefined) return null;
    return { type: 'offer-trade', give: { [surplus]: 1 }, receive: { [missing]: 1 }, recipients };
  }, null);
}
