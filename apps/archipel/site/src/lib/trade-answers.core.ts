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

const MOST_KINDS_PER_COLUMN = 4;

export function isLongCounter({ give, receive }: TradeTerms): boolean {
  return [give, receive].some((cards) => listShownCards(cards).length > MOST_KINDS_PER_COLUMN);
}

const MOST_MARKS_ON_SEPARATE_ROWS = 5;

export function isDenseCounter({ give, receive }: TradeTerms): boolean {
  const cards = [give, receive].flatMap(listShownCards);
  const counts = cards.filter(({ isSeveral }) => isSeveral);
  return cards.length + counts.length > MOST_MARKS_ON_SEPARATE_ROWS;
}

const MOST_KINDS_OF_A_BASE_GAME = 5;

export function hasManyKinds({ give, receive }: TradeTerms): boolean {
  return [give, receive].flatMap(listShownCards).length > MOST_KINDS_OF_A_BASE_GAME;
}

export interface SentAnswer {
  readonly counter: TradeTerms | null;
  readonly hasAccepted: boolean;
}

export function readSentAnswer(answer: TradeAnswer | null): SentAnswer {
  return {
    counter: answer?.kind === 'counter' ? answer : null,
    hasAccepted: answer?.kind === 'accept',
  };
}

const MOST_ANSWERS_PER_ROW = 3;

export function requiresTwoAnswerRows(answerCount: number): boolean {
  return answerCount > MOST_ANSWERS_PER_ROW;
}
