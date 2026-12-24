import { type HandCard, RESOURCES } from '@domain/board/board.types';
import { HAND_CARDS, readCount } from '@domain/rules/hand.core';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { selectCardConcept } from './game-hand.core';
import { selectCardLabelKey } from './game-labels.core';
import type { SeatView } from '@domain/views/seat-view.types';

export interface BankPile {
  readonly kind: HandCard | 'development';
  readonly count: number;
}

export function selectBankConcept(kind: BankPile['kind']): IconConcept {
  return kind === 'development' ? 'development-card.year-of-plenty' : selectCardConcept(kind);
}

export function selectBankLabelKey(kind: BankPile['kind']) {
  return kind === 'development' ? 'build.development-card' : selectCardLabelKey(kind);
}

// @FollowsBlueprint core-view-projection
export function projectBank(view: Pick<SeatView, 'bank' | 'cities' | 'deckCounts'>): BankPile[] {
  const hasCities = view.cities !== null;
  const cards: readonly HandCard[] = hasCities ? HAND_CARDS : RESOURCES;
  const piles = cards.map((card) => ({ kind: card, count: readCount(view.bank, card) }));
  if (hasCities) return piles;
  return [...piles, { kind: 'development', count: view.deckCounts.developmentCards }];
}
