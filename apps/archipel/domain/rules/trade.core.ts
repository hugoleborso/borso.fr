import type { Refusal } from '../action.types';
import type { HandCardCounts } from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';
import type {
  DeclinedTerms,
  GameState,
  OfferId,
  TradeAnswer,
  TradeOffer,
} from '../game-state.types';
import { moveCardsBetweenSeats, moveCardsFromBank, moveCardsToBank } from './build-cost.core';
import { addSeconds } from './deadline.core';
import { isSeatAtTable, refuseTurnAction, requireSeat, requireTurn } from './game-access.core';
import {
  countCards,
  HAND_CARDS,
  hasCommonCard,
  hasOnlyResources,
  hasCards,
  isCountableHand,
  readCount,
} from './hand.core';
import { decidePlay, type Play } from './play.core';
import { computeTradeRates } from './trade-rate.core';
import { IllegalStateError } from '../illegal-state.core';

export const BOT_OFFER_SECONDS = 10;

export interface TradeTerms {
  readonly give: HandCardCounts;
  readonly receive: HandCardCounts;
}

export function isWellFormedTrade(state: Pick<GameState, 'cities'>, terms: TradeTerms): boolean {
  const hasCommodities = state.cities !== null;
  return (
    isCountableHand(terms.give) &&
    isCountableHand(terms.receive) &&
    (hasCommodities || (hasOnlyResources(terms.give) && hasOnlyResources(terms.receive))) &&
    countCards(terms.give) > 0 &&
    countCards(terms.receive) > 0 &&
    !hasCommonCard(terms.give, terms.receive)
  );
}

function refuseBankTrade(state: GameState, seat: SeatIndex, terms: TradeTerms): Refusal | null {
  if (!isWellFormedTrade(state, terms)) return 'invalid-trade';
  const rates = computeTradeRates(state, seat);
  const isMultiple = HAND_CARDS.every((card) => readCount(terms.give, card) % rates[card] === 0);
  const bought = HAND_CARDS.reduce(
    (total, card) => total + readCount(terms.give, card) / rates[card],
    0,
  );
  if (!isMultiple || bought !== countCards(terms.receive)) return 'rate-not-met';
  if (!hasCards(requireSeat(state, seat).hand, terms.give)) return 'insufficient-resources';
  return hasCards(state.bank, terms.receive) ? null : 'bank-empty';
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareBankTrade(state: GameState, seat: SeatIndex, terms: TradeTerms): Play {
  return decidePlay(
    refuseTurnAction(state, seat, ['main']) ?? refuseBankTrade(state, seat, terms),
    () => moveCardsFromBank(moveCardsToBank(state, seat, terms.give), seat, terms.receive),
  );
}

function refuseOffer(
  state: GameState,
  seat: SeatIndex,
  terms: TradeTerms,
  recipients: readonly SeatIndex[],
): Refusal | null {
  const isValidRecipient = (recipient: SeatIndex): boolean =>
    recipient !== seat && isSeatAtTable(state, recipient);
  const hasValidRecipients =
    recipients.length > 0 &&
    new Set(recipients).size === recipients.length &&
    recipients.every(isValidRecipient);
  if (!isWellFormedTrade(state, terms) || !hasValidRecipients) return 'invalid-trade';
  return hasCards(requireSeat(state, seat).hand, terms.give) ? null : 'insufficient-resources';
}

function computeOfferExpiry(
  state: GameState,
  seat: SeatIndex,
  recipients: readonly SeatIndex[],
  openedAt: string,
): string | null {
  const isPlayedByHuman = (current: SeatIndex): boolean =>
    requireSeat(state, current).controller.kind === 'human';
  const isBotAskingAPlayer = !isPlayedByHuman(seat) && recipients.some(isPlayedByHuman);
  return state.rush === null && isBotAskingAPlayer ? addSeconds(openedAt, BOT_OFFER_SECONDS) : null;
}

export function prepareOffer(
  state: GameState,
  seat: SeatIndex,
  terms: TradeTerms,
  recipients: readonly SeatIndex[],
): Play {
  return decidePlay(
    refuseTurnAction(state, seat, ['main']) ?? refuseOffer(state, seat, terms, recipients),
    ({ revision, at }) => ({
      ...state,
      trades: [
        ...state.trades,
        {
          id: revision,
          from: seat,
          give: terms.give,
          receive: terms.receive,
          recipients,
          answers: [],
          expiresAt: computeOfferExpiry(state, seat, recipients, at),
        },
      ],
    }),
  );
}

export function requireOffer(state: Pick<GameState, 'trades'>, offer: OfferId): TradeOffer {
  const found = state.trades.find((trade) => trade.id === offer);
  if (found === undefined) throw new IllegalStateError(`No open offer ${offer}`);
  return found;
}

function isOfferOpen(state: GameState, offer: OfferId): boolean {
  return state.trades.some((trade) => trade.id === offer);
}

function refuseOutsideMain(state: GameState): Refusal | null {
  return state.phase === 'main' ? null : 'wrong-phase';
}

function refuseAnswer(
  state: GameState,
  seat: SeatIndex,
  offerId: OfferId,
  answer: TradeAnswer,
): Refusal | null {
  if (!isOfferOpen(state, offerId)) return 'trade-closed';
  const offer = requireOffer(state, offerId);
  if (!offer.recipients.includes(seat)) return 'not-a-recipient';
  const hand = requireSeat(state, seat).hand;
  switch (answer.kind) {
    case 'refuse':
      return null;
    case 'accept':
      return hasCards(hand, offer.receive) ? null : 'insufficient-resources';
    case 'counter':
      if (!isWellFormedTrade(state, answer)) return 'invalid-trade';
      return hasCards(hand, answer.give) ? null : 'insufficient-resources';
  }
}

export function removeOffer(state: GameState, offer: OfferId): GameState {
  return { ...state, trades: state.trades.filter((trade) => trade.id !== offer) };
}

function hasSameCards(first: HandCardCounts, second: HandCardCounts): boolean {
  return HAND_CARDS.every((card) => readCount(first, card) > 0 === readCount(second, card) > 0);
}

export function isSameExchange(first: TradeTerms, second: TradeTerms): boolean {
  return hasSameCards(first.give, second.give) && hasSameCards(first.receive, second.receive);
}

function rememberAnswer(
  state: GameState,
  seat: SeatIndex,
  { give, receive }: TradeOffer,
  answer: TradeAnswer,
): DeclinedTerms[] {
  const others = state.declinedTerms.filter(
    (declined) => declined.seat !== seat || !isSameExchange(declined, { give, receive }),
  );
  const isDeclinedByPlayer =
    answer.kind === 'refuse' && requireSeat(state, seat).controller.kind === 'human';
  return isDeclinedByPlayer
    ? [...others, { seat, give, receive, turn: requireTurn(state).number }]
    : others;
}

export function prepareAnswer(
  state: GameState,
  seat: SeatIndex,
  offer: OfferId,
  answer: TradeAnswer,
): Play {
  return decidePlay(refuseOutsideMain(state) ?? refuseAnswer(state, seat, offer, answer), () => {
    const open = requireOffer(state, offer);
    const answered: TradeOffer = {
      ...open,
      answers: [...open.answers.filter((entry) => entry.seat !== seat), { seat, answer }],
    };
    return {
      ...state,
      trades: state.trades.map((trade) => (trade.id === offer ? answered : trade)),
      declinedTerms: rememberAnswer(state, seat, open, answer),
    };
  });
}

export function selectAgreedTerms(offer: TradeOffer, partner: SeatIndex): TradeTerms | null {
  const answer = offer.answers.find((entry) => entry.seat === partner)?.answer;
  if (answer?.kind === 'accept') return { give: offer.give, receive: offer.receive };
  if (answer?.kind === 'counter') return { give: answer.receive, receive: answer.give };
  return null;
}

export function requireAgreedTerms(offer: TradeOffer, partner: SeatIndex): TradeTerms {
  const terms = selectAgreedTerms(offer, partner);
  if (terms === null)
    throw new IllegalStateError(`Seat ${partner} agreed to no terms of offer ${offer.id}`);
  return terms;
}

function refuseConfirm(
  state: GameState,
  seat: SeatIndex,
  offerId: OfferId,
  partner: SeatIndex,
): Refusal | null {
  if (!isOfferOpen(state, offerId)) return 'trade-closed';
  const offer = requireOffer(state, offerId);
  if (offer.from !== seat) return 'seat-not-yours';
  const terms = selectAgreedTerms(offer, partner);
  if (terms === null) return 'partner-has-not-accepted';
  const isHeld =
    hasCards(requireSeat(state, seat).hand, terms.give) &&
    hasCards(requireSeat(state, partner).hand, terms.receive);
  return isHeld ? null : 'insufficient-resources';
}

export function prepareConfirm(
  state: GameState,
  seat: SeatIndex,
  offer: OfferId,
  partner: SeatIndex,
): Play {
  return decidePlay(refuseOutsideMain(state) ?? refuseConfirm(state, seat, offer, partner), () => {
    const agreed = requireAgreedTerms(requireOffer(state, offer), partner);
    const given = moveCardsBetweenSeats(state, seat, partner, agreed.give);
    return removeOffer(moveCardsBetweenSeats(given, partner, seat, agreed.receive), offer);
  });
}

function refuseWithdraw(state: GameState, seat: SeatIndex, offer: OfferId): Refusal | null {
  if (!isOfferOpen(state, offer)) return 'trade-closed';
  return requireOffer(state, offer).from === seat ? null : 'seat-not-yours';
}

export function prepareWithdraw(state: GameState, seat: SeatIndex, offer: OfferId): Play {
  return decidePlay(refuseOutsideMain(state) ?? refuseWithdraw(state, seat, offer), () =>
    removeOffer(state, offer),
  );
}

export function prepareExpireOffer(state: GameState, offer: OfferId): Play {
  return decidePlay(isOfferOpen(state, offer) ? null : 'trade-closed', () =>
    removeOffer(state, offer),
  );
}
