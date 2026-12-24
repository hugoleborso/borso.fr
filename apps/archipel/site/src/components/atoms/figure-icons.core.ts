import { HEX_HALF_WIDTH, type Point } from '@site/lib/board/board-geometry.core';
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
  'marker.road-length': 'road-rising',
  'award.longest-road': 'road-rising',
  'piece.blocker': 'blocker',
  'piece.pirate': 'pirate',
} as const satisfies Readonly<Record<string, FigureSprite>>;

export type FigureConcept = keyof typeof FIGURE_OF_CONCEPT;

export interface IconFigure {
  readonly sprite: FigureSprite;
  readonly at: Point;
}

const FOOT: Point = { x: 0, y: 0 };
const NEXT_ROAD: IconFigure = { sprite: 'road-falling', at: { x: HEX_HALF_WIDTH, y: 0 } };

export function listIconFigures(concept: FigureConcept): readonly IconFigure[] {
  const figure = { sprite: FIGURE_OF_CONCEPT[concept], at: FOOT };
  return concept === 'marker.road-length' ? [figure, NEXT_ROAD] : [figure];
}

const FIGURE_OF_CARD: ReadonlyMap<string, FigureConcept> = new Map([
  ['development-card.road-building', 'action.place-road'],
  ['progress-card.free-roads', 'action.place-road'],
  ['progress-card.free-city-wall', 'action.build-city-wall'],
  ['progress-card.cheaper-city', 'action.place-city'],
]);

export function showCardByFigure<Concept extends string>(
  concept: Concept,
): Concept | FigureConcept {
  return FIGURE_OF_CARD.get(concept) ?? concept;
}

export function isFigureConcept(concept: string): concept is FigureConcept {
  return concept in FIGURE_OF_CONCEPT;
}
