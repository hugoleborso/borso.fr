import { readFileSync } from 'node:fs';
import type { InferResponseType } from 'hono/client';
import { derivePositionKey } from '@domain/position-key.core';
import { buildMoveCardId } from '@domain/review-event.core';
import { parseDecksDocument } from '@/decks/deck.utils';
import type { ApiClient } from '@/lib/api.client';
import { Chess } from 'chess.js';
import patterns from '../../content/training/patterns.json';
import plans from '../../content/training/plans.json';
import strategies from '../../content/training/strategy.json';
import words from '../../content/training/words.json';
import endgames from '../../content/training/endgames.json';

export const TODAY = '2026-12-26T19:30:00+01:00';

export type Session = InferResponseType<ApiClient['api']['auth']['session']['$get']>;
export type ReviewPage = InferResponseType<ApiClient['api']['review-events']['$get'], 200>;
export type DeckLinePage = InferResponseType<ApiClient['api']['deck-line-events']['$get'], 200>;
type ReviewEvent = ReviewPage['events'][number];

const DEVICE_ID = '0f1e2d3c-0000-4000-8000-00000000d0d0';
const DAY_MILLISECONDS = 86_400_000;
const DAYS_AGO_OF_DUE_CARDS = 20;

const eventId = (index: number): string =>
  `0f1e2d3c-0000-4000-8000-${String(index).padStart(12, '0')}`;

function buildEvent(
  index: number,
  cardId: string,
  daysAgo: number,
  outcome: 'recalled' | 'missed',
): ReviewEvent {
  const reviewedAt = new Date(
    new Date(TODAY).getTime() - daysAgo * DAY_MILLISECONDS - index * 1000,
  );
  return {
    id: eventId(index),
    cardId,
    outcome,
    reviewedAt: reviewedAt.toISOString(),
    calendarDay: reviewedAt.toISOString().slice(0, 10),
    deviceId: DEVICE_ID,
    receivedAt: reviewedAt.toISOString(),
  };
}

const page = (events: ReviewEvent[]): ReviewPage => ({
  events,
  nextCursor: null,
  hasMore: false,
});

function lineCardIds(deckId: string, movesUci: readonly string[], side: string): string[] {
  const game = new Chess();
  const ids: string[] = [];
  for (const uci of movesUci) {
    if (game.turn() === side.charAt(0))
      ids.push(buildMoveCardId(deckId, derivePositionKey(game.fen())));
    game.move(uci);
  }
  return ids;
}

const builtDecks = parseDecksDocument(
  JSON.parse(readFileSync(new URL('../../site/public/decks.json', import.meta.url), 'utf8')),
);

const learnedCardIds = builtDecks.decks
  .filter((deck) => deck.lines.length > 0)
  .flatMap((deck) =>
    deck.lines.slice(0, 2).flatMap((line) => lineCardIds(deck.id, line.movesUci, deck.side)),
  );

export const HISTORY: ReviewPage = page([
  ...learnedCardIds.map((cardId, index) => buildEvent(index, cardId, 6, 'recalled')),
  ...Array.from({ length: 60 }, (_unused, index) => {
    const word = words[index % words.length];
    return buildEvent(
      1000 + index,
      `word:${word?.id ?? 'pin'}`,
      index % 12,
      index % 5 === 0 ? 'missed' : 'recalled',
    );
  }),
  ...patterns.flatMap((pattern, index) =>
    pattern.positions
      .slice(0, 1)
      .map((position) =>
        buildEvent(2000 + index, `pattern:${pattern.id}-${position.id}`, index % 7, 'recalled'),
      ),
  ),
]);

export const BIG_DAY: ReviewPage = page(
  words
    .slice(0, 40)
    .map((word, index) => buildEvent(3000 + index, `word:${word.id}`, 0, 'recalled')),
);

export const LONG_AGO: ReviewPage = page([
  buildEvent(4000, `word:${words[0]?.id ?? 'pin'}`, 40, 'recalled'),
]);

function longest<Entry>(entries: readonly Entry[], count: number): Entry[] {
  return entries
    .toSorted((left, right) => JSON.stringify(right).length - JSON.stringify(left).length)
    .slice(0, count);
}

const due = (cardIds: readonly string[]): ReviewPage =>
  page(
    cardIds.map((cardId, index) =>
      buildEvent(5000 + index, cardId, DAYS_AGO_OF_DUE_CARDS - index, 'missed'),
    ),
  );

export const PLAN_LABELS = plans;

export const DUE_STRATEGY = longest(strategies, 5).map(({ id }) => due([`strategy:${id}`]));
export const DUE_WORDS = longest(words, 2).flatMap(({ id }) => [
  due([`word:${id}`]),
  due([`word:${id}-meaning`]),
]);
export const DUE_PATTERNS = longest(patterns, 2).map((pattern) =>
  due([`pattern:${pattern.id}-${pattern.positions[0]?.id ?? ''}`]),
);
export const DUE_LESSONS = longest(endgames, 3).map(({ id }) => due([`endgame:${id}`]));

const ADDED_AT = '2026-12-20T10:00:00.000Z';
const WHITE_REPLIES = [
  'c7c5',
  'e7e5',
  'e7e6',
  'c7c6',
  'd7d5',
  'd7d6',
  'g7g6',
  'g8f6',
  'b8c6',
  'a7a6',
  'b7b6',
  'h7h6',
  'f7f6',
];
const BLACK_OPENERS = [
  'd2d4',
  'e2e4',
  'c2c4',
  'g1f3',
  'g2g3',
  'b2b3',
  'f2f4',
  'e2e3',
  'b1c3',
  'd2d3',
  'b2b4',
  'a2a3',
  'h2h3',
];

function deckLine(
  index: number,
  side: 'white' | 'black',
  movesUci: string[],
): DeckLinePage['events'][number] {
  return {
    id: eventId(9000 + index),
    kind: 'line-added',
    side,
    movesUci,
    openingName: index % 2 === 0 ? 'Défense sicilienne : variante Najdorf, attaque anglaise' : null,
    occurredAt: ADDED_AT,
    calendarDay: '2026-12-20',
    deviceId: DEVICE_ID,
    receivedAt: ADDED_AT,
  };
}

export const MY_LINES: DeckLinePage = {
  events: [
    ...WHITE_REPLIES.map((reply, index) => deckLine(index, 'white', ['e2e4', reply, 'b1c3'])),
    ...BLACK_OPENERS.map((opener, index) => deckLine(100 + index, 'black', [opener, 'e7e6'])),
  ],
  nextCursor: null,
  hasMore: false,
};
