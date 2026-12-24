import type { SeatIndex } from '@domain/game-settings.types';
import type { TradeAnswer, TradeOffer } from '@domain/game-state.types';
import { requireAgreedTerms, type TradeTerms } from '@domain/rules/trade.core';
import { listShownCards } from '@site/lib/log-entries.core';

// @FollowsBlueprint core-view-projection
export function readAnswer(offer: TradeOffer | null, seat: SeatIndex | null): TradeAnswer | null {
  return offer?.answers.find((entry) => entry.seat === seat)?.answer ?? null;
}

export function readCounterForProposer(offer: TradeOffer, seat: SeatIndex): TradeTerms | null {
  return readAnswer(offer, seat)?.kind === 'counter' ? requireAgreedTerms(offer, seat) : null;
}

export function hasCounter(offer: TradeOffer): boolean {
  return offer.answers.some(({ answer }) => answer.kind === 'counter');
}

const MOST_KINDS_PER_COLUMN = 4;

export function isLongCounter({ give, receive }: TradeTerms): boolean {
  return [give, receive].some((cards) => listShownCards(cards).length > MOST_KINDS_PER_COLUMN);
}

export interface SentAnswer {
  readonly counter: TradeTerms | null;
  readonly hasAccepted: boolean;
  readonly hasRefused: boolean;
}

export function readSentAnswer(answer: TradeAnswer | null): SentAnswer {
  return {
    counter: answer?.kind === 'counter' ? answer : null,
    hasAccepted: answer?.kind === 'accept',
    hasRefused: answer?.kind === 'refuse',
  };
}
