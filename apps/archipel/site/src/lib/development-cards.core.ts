import type { DevelopmentCardPlay } from '@domain/action.types';
import type { Resource } from '@domain/board/board.types';
import type { DevelopmentCardKind } from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import {
  type CardRefusal,
  explainDevelopmentRefusal,
  YEAR_OF_PLENTY_PICKS,
} from './card-refusal.core';
import { listOfferedOfType } from './game-screen.core';

export interface DevelopmentCardState {
  readonly kind: DevelopmentCardKind;
  readonly count: number;
  readonly plays: readonly DevelopmentCardPlay[];
  readonly refusal: CardRefusal | null;
}

const DEVELOPMENT_CARD_ORDER: readonly DevelopmentCardKind[] = [
  'knight',
  'road-building',
  'year-of-plenty',
  'monopoly',
  'victory-point',
];

// @FollowsBlueprint core-view-projection
export function projectDevelopmentCards(view: SeatView): DevelopmentCardState[] {
  const cards = view.ownHand?.developmentCards ?? {};
  const plays = listOfferedOfType(view, 'play-development-card').map((action) => action.card);
  return DEVELOPMENT_CARD_ORDER.map((kind) => ({
    kind,
    count: cards[kind] ?? 0,
    plays: plays.filter((play) => play.kind === kind),
    refusal: explainDevelopmentRefusal(view, kind),
  }));
}

export function findDevelopmentPlay(
  plays: readonly DevelopmentCardPlay[],
  picked: readonly Resource[],
): DevelopmentCardPlay | null {
  return (
    plays.find((play) => {
      switch (play.kind) {
        case 'knight':
        case 'road-building':
          return true;
        case 'monopoly':
          return picked.length === 1 && play.resource === picked[0];
        case 'year-of-plenty':
          return [...play.resources].sort().join() === [...picked].sort().join();
      }
    }) ?? null
  );
}

export function countResourcesToPick(kind: DevelopmentCardKind): number {
  switch (kind) {
    case 'monopoly':
      return 1;
    case 'year-of-plenty':
      return YEAR_OF_PLENTY_PICKS;
    default:
      return 0;
  }
}

export function addPickedResource(
  picked: readonly Resource[],
  resource: Resource,
  toPick: number,
): readonly Resource[] {
  return picked.length >= toPick ? [...picked.slice(1), resource] : [...picked, resource];
}

export function requiresResourcePick(card: DevelopmentCardState): boolean {
  return card.plays.length > 0 && countResourcesToPick(card.kind) > 0;
}
