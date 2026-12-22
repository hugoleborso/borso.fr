import { buildTrainingCardId } from '@domain/review-event.core';
import { hashText } from '@/training/openings/seeded-order.utils';
import type { TextRef, TrainingCard } from '@/training/training-card.types';
import { ALL_SQUARES, isKnightMove } from './board-geometry.core';
import { buildEmptyBoard, buildPlainChoices } from './square-cards.core';

export interface KnightRoute {
  departure: string;
  arrival: string;
  squares: readonly string[];
  shortestRouteCount: number;
}

interface KnightSquare {
  square: string;
  targets: Set<KnightSquare>;
}

const CROSSING_RATING = 1150;
const CROSSING_CARD_COUNT = 40;
const CROSSING_MOVE_COUNT = 2;
const COUNT_DRILLS = [
  { moveCount: 2, cardCount: 20, rating: 1050 },
  { moveCount: 3, cardCount: 20, rating: 1300 },
  { moveCount: 4, cardCount: 20, rating: 1550 },
  { moveCount: 5, cardCount: 12, rating: 1750 },
  { moveCount: 6, cardCount: 4, rating: 1900 },
] as const;
const CHOICE_COUNT = 4;
const LOWEST_CHOICES = Array.from(
  { length: COUNT_DRILLS.length + 1 - CHOICE_COUNT + 1 },
  (_, index) => index + 1,
);
const ROUTE_SEPARATOR = ', ';

function linkKnightSquares(): KnightSquare[] {
  const knightSquares: KnightSquare[] = ALL_SQUARES.map((square) => ({
    square,
    targets: new Set(),
  }));
  for (const departure of knightSquares) {
    for (const target of knightSquares) {
      if (isKnightMove(departure.square, target.square)) departure.targets.add(target);
    }
  }
  return knightSquares;
}

function listShortestRoutesFrom(departure: KnightSquare): KnightRoute[] {
  const routeByArrival = new Map<KnightSquare, KnightRoute>([
    [
      departure,
      {
        departure: departure.square,
        arrival: departure.square,
        squares: [departure.square],
        shortestRouteCount: 1,
      },
    ],
  ]);
  for (const [{ targets }, route] of routeByArrival) {
    for (const target of targets) {
      const known = routeByArrival.get(target);
      if (known === undefined) {
        routeByArrival.set(target, {
          ...route,
          arrival: target.square,
          squares: [...route.squares, target.square],
        });
      } else if (known.squares.length === route.squares.length + 1) {
        known.shortestRouteCount += route.shortestRouteCount;
      }
    }
  }
  return [...routeByArrival.values()];
}

export function listShortestKnightRoutes(): KnightRoute[] {
  return linkKnightSquares().flatMap(listShortestRoutesFrom);
}

function selectRoutes(routes: readonly KnightRoute[], cardCount: number): KnightRoute[] {
  return routes
    .map((route) => ({ route, rank: hashText(`${route.departure}${route.arrival}`) }))
    .toSorted((left, right) => left.rank - right.rank)
    .slice(0, cardCount)
    .map(({ route }) => route);
}

function describeRoute({ squares }: KnightRoute): TextRef {
  return {
    kind: 'key',
    key: 'drills.vision.knight-route.explanation',
    values: { route: squares.join(ROUTE_SEPARATOR) },
  };
}

function listCountChoices(moveCount: number, seed: string): string[] {
  const lowestChoices = LOWEST_CHOICES.filter(
    (lowest) => lowest <= moveCount && moveCount < lowest + CHOICE_COUNT,
  );
  const lowestChoice = Number(lowestChoices[hashText(seed) % lowestChoices.length]);
  return Array.from({ length: CHOICE_COUNT }, (_, index) => String(lowestChoice + index));
}

function buildCountCard(route: KnightRoute, moveCount: number, rating: number): TrainingCard {
  const { departure, arrival } = route;
  const subject = `knight-count-${departure}-${arrival}`;
  return {
    cardId: buildTrainingCardId('vision', subject),
    skill: 'vision',
    rating,
    board: buildEmptyBoard('white'),
    steps: [
      {
        kind: 'choice',
        prompt: {
          kind: 'key',
          key: 'drills.vision.knight-route.count-prompt',
          spokenKey: 'drills.vision.knight-route.spoken-count-prompt',
          values: { departure, arrival },
        },
        choices: buildPlainChoices(listCountChoices(moveCount, subject)),
        answerId: String(moveCount),
        feedback: null,
      },
    ],
    explanation: describeRoute(route),
    sourceUrl: null,
  };
}

function buildCrossingCard(route: KnightRoute): TrainingCard {
  const { departure, arrival } = route;
  return {
    cardId: buildTrainingCardId('vision', `knight-crossing-${departure}-${arrival}`),
    skill: 'vision',
    rating: CROSSING_RATING,
    board: buildEmptyBoard('white'),
    steps: [
      {
        kind: 'squares',
        prompt: {
          kind: 'key',
          key: 'drills.vision.knight-route.crossing-prompt',
          spokenKey: 'drills.vision.knight-route.spoken-crossing-prompt',
          values: { departure, arrival },
        },
        answerSquares: route.squares.slice(1, -1),
        feedback: null,
      },
    ],
    explanation: describeRoute(route),
    sourceUrl: null,
  };
}

// @FollowsBlueprint core-projection
export function listKnightRouteCards(): TrainingCard[] {
  const routes = listShortestKnightRoutes();
  const countCards = COUNT_DRILLS.flatMap(({ moveCount, cardCount, rating }) =>
    selectRoutes(
      routes.filter(({ squares }) => squares.length === moveCount + 1),
      cardCount,
    ).map((route) => buildCountCard(route, moveCount, rating)),
  );
  const crossingRoutes = routes.filter(
    ({ squares, shortestRouteCount }) =>
      squares.length === CROSSING_MOVE_COUNT + 1 && shortestRouteCount === 1,
  );
  return [
    ...countCards,
    ...selectRoutes(crossingRoutes, CROSSING_CARD_COUNT).map(buildCrossingCard),
  ];
}
