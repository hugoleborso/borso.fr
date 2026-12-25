import type { Action } from '@domain/action.types';
import { type HandCardCounts, RESOURCES, type Resource } from '@domain/board/board.types';
import type { BotStyle, SeatIndex } from '@domain/game-settings.types';
import type { TradeAnswer, TradeAnswerEntry, TradeOffer } from '@domain/game-state.types';
import { BUILD_COSTS, type Purchase } from '@domain/rules/build-cost.core';
import { countCards, readCount } from '@domain/rules/hand.core';
import { isSameExchange, type TradeTerms } from '@domain/rules/trade.core';
import type { SeatView } from '@domain/views/seat-view.types';
import { projectAction, readPosition } from './bot-position.core';
import { STYLE_WEIGHTS } from './bot-styles.core';
import {
  hasRolledJustNow,
  listLegalOfType,
  listOwnOffers,
  readOwnHand,
  readOwnSeat,
  readPublicState,
} from './bot-view.core';
import { scoreGreedyValue } from './greedy-value.core';
import { canWinInATurn } from './turn-gain.core';

export const TRADE_MARGINS: Readonly<Record<BotStyle, number>> = {
  merchant: 0.25,
  builder: 0.5,
  cautious: 1.0,
};

export const DECLINED_TERMS_MEMORY_ROUNDS = 2;
export const EXTRA_CARD_VALUE = 0.5;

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

export function answerByCount(offer: TradeTerms): TradeAnswer['kind'] {
  return countCards(offer.give) >= countCards(offer.receive) ? 'accept' : 'refuse';
}

export function canPartnerWinAfter(view: SeatView, partner: SeatIndex, terms: TradeTerms): boolean {
  const { handCount } = readPublicState(view, partner);
  return canWinInATurn(
    view,
    partner,
    handCount - countCards(terms.give) + countCards(terms.receive),
  );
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
  const extraCards = countCards(offer.give) - countCards(offer.receive);
  const gainedValue =
    scoreGreedyValue(traded, weights) -
    scoreGreedyValue(position, weights) +
    EXTRA_CARD_VALUE * extraCards;
  // Stryker disable next-line EqualityOperator: equivalent mutant, since a gain exactly equal to the margin is a tie no position reaches
  return gainedValue > TRADE_MARGINS[style] ? 'accept' : 'refuse';
}

export type AnswerTerms = (terms: TradeTerms) => TradeAnswer['kind'];

function isWorthConfirming(
  view: SeatView,
  offer: TradeOffer,
  { seat: partner, answer }: TradeAnswerEntry,
  answerTerms: AnswerTerms,
): boolean {
  const counter = answer.kind === 'counter' ? answer : null;
  const terms = counter ?? { give: offer.receive, receive: offer.give };
  if (canPartnerWinAfter(view, partner, terms)) return false;
  return counter === null || answerTerms(counter) === 'accept';
}

export function settleOwnOffers(view: SeatView, answerTerms: AnswerTerms): Action | null {
  const offers = listOwnOffers(view);
  const confirmed = listLegalOfType(view, 'confirm-trade').find((action) =>
    offers.some(
      (offer) =>
        offer.id === action.offer &&
        offer.answers.some(
          (entry) =>
            entry.seat === action.partner && isWorthConfirming(view, offer, entry, answerTerms),
        ),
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

function findNeededTrade(hand: HandCardCounts): TradeTerms | null {
  return PROPOSAL_TARGETS.reduce<TradeTerms | null>((terms, target) => {
    if (terms !== null) return terms;
    const cost = BUILD_COSTS[target];
    const missing = findMissingCard(hand, cost);
    const surplus = findSurplusCard(hand, cost);
    if (missing === undefined || surplus === undefined) return null;
    return { give: { [surplus]: 1 }, receive: { [missing]: 1 } };
  }, null);
}

function hasDeclinedLately(view: SeatView, seat: SeatIndex, terms: TradeTerms): boolean {
  const { rush, turn, seats } = view;
  // Stryker disable next-line OptionalChaining: equivalent mutant, since canOffer lets a game with no rush through only on the turn of the seat
  const now = rush === null ? turn?.number : rush.interval;
  const turnsPerRound = rush === null ? seats.length : 1;
  return view.declinedTerms.some(
    (declined) =>
      declined.seat === seat &&
      Number(now) - declined.turn <= DECLINED_TERMS_MEMORY_ROUNDS * turnsPerRound &&
      isSameExchange(declined, terms),
  );
}

export function proposeOneOffer(view: SeatView): Action | null {
  if (!canOffer(view) || !hasRolledJustNow(view)) return null;
  const terms = findNeededTrade(readOwnHand(view).hand);
  if (terms === null) return null;
  const { give, receive } = terms;
  const recipients = view.seats
    .map((current) => current.seat)
    .filter((other) => other !== readOwnSeat(view))
    .filter((other) => !hasDeclinedLately(view, other, terms))
    .filter((other) => !canPartnerWinAfter(view, other, { give: receive, receive: give }));
  return recipients.length === 0 ? null : { type: 'offer-trade', give, receive, recipients };
}
