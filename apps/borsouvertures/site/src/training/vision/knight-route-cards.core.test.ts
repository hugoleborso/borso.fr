import { describe, expect, it } from 'vitest';
import type { TrainingCard } from '@/training/training-card.types';
import { ALL_SQUARES, isKnightMove } from './board-geometry.core';
import { listKnightRouteCards, listShortestKnightRoutes } from './knight-route-cards.core';

const EMPTY_BOARD = {
  fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1',
  orientation: 'white',
  introMoveUci: null,
  arePiecesHidden: true,
};

function countMovesByWidening(departure: string, arrival: string): number {
  let reached = new Set([departure]);
  let moveCount = 0;
  while (!reached.has(arrival)) {
    const previouslyReached = reached;
    reached = new Set(
      ALL_SQUARES.filter((square) =>
        [...previouslyReached].some((start) => isKnightMove(start, square)),
      ),
    );
    moveCount += 1;
  }
  return moveCount;
}

function readPair({ cardId }: TrainingCard): [string, string] {
  const [departure = '', arrival = ''] = cardId.split('-').slice(-2);
  return [departure, arrival];
}

function readRoute(card: TrainingCard): string[] {
  const route = card.explanation?.kind === 'key' ? card.explanation.values?.route : undefined;
  if (typeof route !== 'string') throw new TypeError('a route card explains its route');
  return route.split(', ');
}

function listCardsOf(drill: string): TrainingCard[] {
  return listKnightRouteCards().filter(({ cardId }) => cardId.startsWith(`vision:knight-${drill}`));
}

describe('listShortestKnightRoutes', () => {
  it('joins every pair of squares by legal knight moves', () => {
    const routes = listShortestKnightRoutes();
    expect(routes).toHaveLength(64 * 64);
    expect(routes.find(({ departure, arrival }) => departure === arrival)).toEqual({
      departure: 'a8',
      arrival: 'a8',
      squares: ['a8'],
      shortestRouteCount: 1,
    });
    const isBroken = routes.some(({ squares }) =>
      squares.some(
        (square, index) => index > 0 && !isKnightMove(String(squares[index - 1]), square),
      ),
    );
    expect(isBroken).toBe(false);
  });

  it.each([
    { departure: 'b1', arrival: 'c3', moveCount: 1, shortestRouteCount: 1 },
    { departure: 'b1', arrival: 'd5', moveCount: 2, shortestRouteCount: 1 },
    { departure: 'a1', arrival: 'd4', moveCount: 2, shortestRouteCount: 2 },
    { departure: 'a1', arrival: 'b2', moveCount: 4, shortestRouteCount: 10 },
    { departure: 'a1', arrival: 'h8', moveCount: 6, shortestRouteCount: 108 },
  ])(
    'counts $shortestRouteCount routes of $moveCount moves from $departure to $arrival',
    ({ departure, arrival, moveCount, shortestRouteCount }) => {
      const route = listShortestKnightRoutes().find(
        (candidate) => candidate.departure === departure && candidate.arrival === arrival,
      );
      expect(route?.squares).toHaveLength(moveCount + 1);
      expect(route?.shortestRouteCount).toBe(shortestRouteCount);
    },
  );
});

describe('listKnightRouteCards', () => {
  it('asks the fewest moves of a knight, with the count among four that follow', () => {
    for (const card of listCardsOf('count')) {
      const [departure, arrival] = readPair(card);
      const moveCount = countMovesByWidening(departure, arrival);
      const [step] = card.steps;
      if (step.kind !== 'choice') throw new Error('a count card asks one choice');
      const counts = step.choices.map(({ id }) => Number(id));
      expect(step.answerId).toBe(String(moveCount));
      expect(counts).toContain(moveCount);
      expect(counts.map((count) => count - Number(counts[0]))).toEqual([0, 1, 2, 3]);
      expect(Math.min(...counts)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...counts)).toBeLessThanOrEqual(6);
      expect(readRoute(card)).toHaveLength(moveCount + 1);
    }
  });

  it('does not let the first count give the answer away', () => {
    const offsets = listCardsOf('count').map((card) => {
      const [step] = card.steps;
      return step.kind === 'choice' && step.choices.findIndex(({ id }) => id === step.answerId);
    });
    expect(new Set(offsets)).toEqual(new Set([0, 1, 2, 3]));
  });

  it('asks more of the short routes and rates the long ones higher', () => {
    const cardCountByRating = new Map<number, number>();
    for (const { rating } of listCardsOf('count')) {
      cardCountByRating.set(rating, (cardCountByRating.get(rating) ?? 0) + 1);
    }
    expect([...cardCountByRating]).toEqual([
      [1050, 20],
      [1300, 20],
      [1550, 20],
      [1750, 12],
      [1900, 4],
    ]);
  });

  it('builds the whole card of the longest route', () => {
    const card = listCardsOf('count').find(({ cardId }) => cardId === 'vision:knight-count-a1-h8');
    expect(card).toEqual({
      cardId: 'vision:knight-count-a1-h8',
      skill: 'vision',
      rating: 1900,
      board: EMPTY_BOARD,
      steps: [
        {
          kind: 'choice',
          prompt: {
            kind: 'key',
            key: 'drills.vision.knight-route.count-prompt',
            spokenKey: 'drills.vision.knight-route.spoken-count-prompt',
            values: { departure: 'a1', arrival: 'h8' },
          },
          choices: ['3', '4', '5', '6'].map((count) => ({
            id: count,
            label: { kind: 'content', text: { en: count, fr: count } },
          })),
          answerId: '6',
          feedback: null,
        },
      ],
      explanation: {
        kind: 'key',
        key: 'drills.vision.knight-route.explanation',
        values: { route: expect.stringMatching(/^a1, .+, h8$/) as unknown },
      },
      sourceUrl: null,
    });
  });

  it('asks the only square a knight can go through', () => {
    const cards = listCardsOf('crossing');
    expect(cards).toHaveLength(40);
    for (const card of cards) {
      const [departure, arrival] = readPair(card);
      const crossings = ALL_SQUARES.filter(
        (square) => isKnightMove(departure, square) && isKnightMove(square, arrival),
      );
      expect(crossings).toHaveLength(1);
      expect(card).toEqual({
        cardId: `vision:knight-crossing-${departure}-${arrival}`,
        skill: 'vision',
        rating: 1150,
        board: EMPTY_BOARD,
        steps: [
          {
            kind: 'squares',
            prompt: {
              kind: 'key',
              key: 'drills.vision.knight-route.crossing-prompt',
              spokenKey: 'drills.vision.knight-route.spoken-crossing-prompt',
              values: { departure, arrival },
            },
            answerSquares: crossings,
            feedback: null,
          },
        ],
        explanation: {
          kind: 'key',
          key: 'drills.vision.knight-route.explanation',
          values: { route: [departure, ...crossings, arrival].join(', ') },
        },
        sourceUrl: null,
      });
    }
  });

  it('keeps the same cards for good', () => {
    expect(new Set(listKnightRouteCards().map(({ cardId }) => cardId)).size).toBe(116);
    expect(
      listKnightRouteCards()
        .slice(0, 3)
        .map(({ cardId }) => cardId),
    ).toMatchInlineSnapshot(`
      [
        "vision:knight-count-c2-b5",
        "vision:knight-count-h7-h3",
        "vision:knight-count-e5-b4",
      ]
    `);
    expect(
      listCardsOf('crossing')
        .slice(0, 3)
        .map(({ cardId }) => cardId),
    ).toMatchInlineSnapshot(`
      [
        "vision:knight-crossing-h7-h3",
        "vision:knight-crossing-h7-h5",
        "vision:knight-crossing-g8-e4",
      ]
    `);
  });
});
