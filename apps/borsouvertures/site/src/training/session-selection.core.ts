import { type CalendarDay, deriveCalendarDay } from '@domain/calendar-day.core';
import type { CardId } from '@domain/review-event.core';
import type { CardState } from '@/review/scheduler.core';
import { orderBySeed } from './seeded-order.core';
import type { Skill, TrainingCard, TrainingSource } from './training-card.types';

export const SKILLS: readonly Skill[] = [
  'tactics',
  'endgames',
  'openings',
  'patterns',
  'strategy',
  'words',
  'vision',
  'reflex',
  'blunders',
];

export const SESSION_LENGTH_BY_SKILL: Record<Skill, number> = {
  tactics: 8,
  endgames: 6,
  openings: 10,
  patterns: 8,
  strategy: 5,
  words: 10,
  vision: 12,
  reflex: 5,
  blunders: 5,
};

export interface SessionSelectionInput {
  cards: readonly TrainingCard[];
  states: ReadonlyMap<CardId, CardState>;
  rating: number;
  today: CalendarDay;
  utcOffsetMinutes: number;
  count: number;
  seed: string;
}

interface SeenCard {
  card: TrainingCard;
  dueAt: string;
}

const RATING_MARGIN_FOR_SEVENTY_PERCENT = 147;
const POOL_SIZE_PER_CARD = 5;

function readCardId(card: TrainingCard): CardId {
  return card.cardId;
}

function listSeenCards(input: SessionSelectionInput): SeenCard[] {
  return input.cards
    .map((card) => ({ card, dueAt: input.states.get(card.cardId)?.dueAt ?? null }))
    .filter((seen): seen is SeenCard => seen.dueAt !== null)
    .toSorted(
      (left, right) =>
        left.dueAt.localeCompare(right.dueAt, 'en') ||
        left.card.cardId.localeCompare(right.card.cardId, 'en'),
    );
}

function selectUnseenCards(input: SessionSelectionInput): TrainingCard[] {
  const targetRating = input.rating - RATING_MARGIN_FOR_SEVENTY_PERCENT;
  const unseen = orderBySeed(
    input.cards.filter((card) => typeof input.states.get(card.cardId)?.dueAt !== 'string'),
    readCardId,
    input.seed,
  );
  const nearest = new Set(
    unseen
      .toSorted(
        (left, right) =>
          Math.abs(left.rating - targetRating) - Math.abs(right.rating - targetRating),
      )
      .slice(0, input.count * POOL_SIZE_PER_CARD),
  );
  return unseen.filter((card) => nearest.has(card));
}

// @FollowsBlueprint domain-shared-selection
export function selectSessionCards(input: SessionSelectionInput): TrainingCard[] {
  const seen = listSeenCards(input);
  const isDue = ({ dueAt }: SeenCard) =>
    deriveCalendarDay(new Date(dueAt), input.utcOffsetMinutes) <= input.today;
  const dueCards = seen.filter((card) => isDue(card));
  const laterCards = seen.filter((card) => !isDue(card));
  return [
    ...dueCards.map(({ card }) => card),
    ...selectUnseenCards(input),
    ...laterCards.map(({ card }) => card),
  ].slice(0, input.count);
}

export function listCardsOfGame(
  cards: readonly TrainingCard[],
  gameId: string | null,
): readonly TrainingCard[] {
  return gameId === null
    ? cards
    : cards.filter((card) => card.cardId.startsWith(`blunder:${gameId}-`));
}

export function mergeTrainingSources(sources: readonly TrainingSource[]): TrainingSource {
  return { listCards: () => sources.flatMap((source) => source.listCards()) };
}
