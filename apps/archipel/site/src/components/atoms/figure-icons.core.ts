import type { FigureSprite } from '@site/lib/board/figure-atlas.core';

// @FollowsBlueprint core-lookup-table
export const FIGURE_OF_CONCEPT = {
  'action.place-road': 'road-rising',
  'action.place-settlement': 'settlement',
  'action.place-city': 'city',
  'action.place-ship': 'ship',
  'action.move-ship': 'ship',
  'action.build-city-wall': 'walled-city',
  'action.build-defender': 'idle-defender',
  'action.place-deserted-defender': 'idle-defender',
  'refusal.distance-rule': 'settlement',
  'refusal.city-required': 'city',
  'refusal.wall-limit-reached': 'walled-city',
  'refusal.defender-not-allowed': 'idle-defender',
  'refusal.defender-inactive': 'idle-defender',
  'refusal.ship-not-movable': 'ship',
  'marker.defender': 'idle-defender',
} as const satisfies Readonly<Record<string, FigureSprite>>;

export type FigureConcept = keyof typeof FIGURE_OF_CONCEPT;

export function isFigureConcept(concept: string): concept is FigureConcept {
  return concept in FIGURE_OF_CONCEPT;
}
