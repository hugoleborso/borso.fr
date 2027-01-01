import { type CalendarDay, deriveCalendarDay, shiftCalendarDay } from '@domain/calendar-day.core';
import {
  type CardId,
  listReviewEventsInReplayOrder,
  type ReviewEvent,
} from '@domain/review-event.core';
import { listDeckCards } from '@/decks/card.core';
import type { BuiltDeck, Card, NameCard, TrapCard } from '@/decks/deck.utils';
import { readDueInstant } from './due.core';
import {
  type LineProgress,
  type LineRef,
  projectLineProgress,
  selectLinesToReview,
  selectNextLineToLearn,
} from './line-progress.core';
import { type CardState, replayCardStates, type Scheduler } from './scheduler.core';

export type AskedCard = NameCard | TrapCard;

export interface CardsToAsk {
  dueCardIds: CardId[];
  newCardIds: CardId[];
}

export interface DailyPlan extends CardsToAsk {
  day: CalendarDay;
  lines: LineRef[];
}

export interface DeckProgress extends CardsToAsk {
  deckId: string;
  lines: LineProgress[];
  learnedLineCount: number;
  cardIds: CardId[];
}

export interface DayCounts {
  lineCount: number;
  cardCount: number;
}

export interface TrainerProgress {
  plan: DailyPlan;
  tomorrow: DayCounts;
  nextLine: LineRef | null;
  deckProgress: DeckProgress[];
}

export interface TrainerProgressInput {
  decks: readonly BuiltDeck[];
  events: readonly ReviewEvent[];
  scheduler: Scheduler;
  now: Date;
  utcOffsetMinutes: number;
  newCardsPerDay: number;
}

export interface CardSession {
  cardIds: CardId[];
  newCardCount: number;
}

function isAskedCard(card: Card): card is AskedCard {
  return card.kind !== 'move';
}

interface CardSchedule {
  states: ReadonlyMap<CardId, CardState>;
  utcOffsetMinutes: number;
}

function listDueCardIds(
  cards: readonly AskedCard[],
  { states, utcOffsetMinutes }: CardSchedule,
  day: CalendarDay,
): CardId[] {
  return cards
    .map(({ cardId }) => ({
      cardId,
      dueAt: readDueInstant(states.get(cardId), day, utcOffsetMinutes),
    }))
    .filter((due): due is { cardId: CardId; dueAt: string } => due.dueAt !== null)
    .sort(
      (left, right) =>
        left.dueAt.localeCompare(right.dueAt, 'en') ||
        left.cardId.localeCompare(right.cardId, 'en'),
    )
    .map((due) => due.cardId);
}

function listNewCardIds(cards: readonly AskedCard[], { states }: CardSchedule): CardId[] {
  return cards.map((card) => card.cardId).filter((cardId) => !states.has(cardId));
}

export function countCardsIntroducedOn(events: readonly ReviewEvent[], day: CalendarDay): number {
  const firstDayByCard = new Map<CardId, CalendarDay>();
  const latestDayFirst = [...events].sort((left, right) =>
    right.calendarDay.localeCompare(left.calendarDay, 'en'),
  );
  for (const event of latestDayFirst) firstDayByCard.set(event.cardId, event.calendarDay);
  return [...firstDayByCard.values()].filter((firstDay) => firstDay === day).length;
}

export function listDailyCards(
  decks: readonly BuiltDeck[],
  startedDeckIds: ReadonlySet<string>,
): AskedCard[] {
  return listDeckCards(
    decks.map((deck) => ({
      cards: deck.cards
        .filter(isAskedCard)
        .filter((card) => card.kind === 'name' || startedDeckIds.has(deck.id)),
    })),
  );
}

function projectDeckProgress(
  deck: BuiltDeck,
  allLines: readonly LineProgress[],
  schedule: CardSchedule,
  today: CalendarDay,
): DeckProgress {
  const cards = deck.cards.filter(isAskedCard);
  const lines = allLines.filter((line) => line.deckId === deck.id);
  return {
    deckId: deck.id,
    lines,
    learnedLineCount: lines.filter((line) => line.isLearned).length,
    cardIds: cards.map((card) => card.cardId),
    dueCardIds: listDueCardIds(cards, schedule, today),
    newCardIds: listNewCardIds(cards, schedule),
  };
}

function findLastPlayedDeckId(input: TrainerProgressInput): string | null {
  const deckIdByCard = new Map(
    listDeckCards(input.decks)
      .filter((card) => card.kind !== 'name')
      .map((card) => [card.cardId, card.deckId]),
  );
  return (
    listReviewEventsInReplayOrder(input.events, input.now)
      .map((event) => deckIdByCard.get(event.cardId))
      .reverse()
      .find((deckId) => deckId !== undefined) ?? null
  );
}

// @FollowsBlueprint core-view-projection
export function projectTrainerProgress(input: TrainerProgressInput): TrainerProgress {
  const { decks, events, utcOffsetMinutes } = input;
  const states = replayCardStates(events, input.scheduler, input.now);
  const schedule: CardSchedule = { states, utcOffsetMinutes };
  const today = deriveCalendarDay(input.now, utcOffsetMinutes);
  const tomorrow = shiftCalendarDay(today, 1);
  const lineInput = { decks, events, states, utcOffsetMinutes };
  const lines = projectLineProgress({ ...lineInput, day: today });
  const linesTomorrow = projectLineProgress({ ...lineInput, day: tomorrow });
  const deckProgress = decks.map((deck) => projectDeckProgress(deck, lines, schedule, today));
  const startedDeckIds = new Set(lines.filter((line) => line.isLearned).map((line) => line.deckId));
  const dailyCards = listDailyCards(decks, startedDeckIds);
  const askedCardIds = new Set(deckProgress.flatMap((deck) => deck.cardIds));
  const introducedToday = countCardsIntroducedOn(
    events.filter((event) => askedCardIds.has(event.cardId)),
    today,
  );
  const lastPlayedDeckId = findLastPlayedDeckId(input);
  return {
    plan: {
      day: today,
      lines: selectLinesToReview(lines, today),
      dueCardIds: listDueCardIds(dailyCards, schedule, today),
      newCardIds: listNewCardIds(dailyCards, schedule).slice(
        0,
        Math.max(0, input.newCardsPerDay - introducedToday),
      ),
    },
    tomorrow: {
      lineCount: selectLinesToReview(linesTomorrow, tomorrow).length,
      cardCount: listDueCardIds(dailyCards, schedule, tomorrow).length,
    },
    nextLine:
      selectNextLineToLearn(lines.filter((line) => line.deckId === lastPlayedDeckId)) ??
      selectNextLineToLearn(lines),
    deckProgress,
  };
}

export function findDeckProgress(progress: TrainerProgress, deckId: string): DeckProgress | null {
  return progress.deckProgress.find((deck) => deck.deckId === deckId) ?? null;
}

export function countDailyCards({ dueCardIds, newCardIds }: CardsToAsk): number {
  return dueCardIds.length + newCardIds.length;
}

export function isPlanEmpty(plan: DailyPlan): boolean {
  return plan.lines.length + countDailyCards(plan) === 0;
}

function buildCardSession({ dueCardIds, newCardIds }: CardsToAsk): CardSession {
  return { cardIds: [...dueCardIds, ...newCardIds], newCardCount: newCardIds.length };
}

export function selectCardSession(progress: TrainerProgress, deckId: string | null): CardSession {
  if (deckId === null) return buildCardSession(progress.plan);
  const deck = findDeckProgress(progress, deckId);
  if (deck === null) return { cardIds: [], newCardCount: 0 };
  if (countDailyCards(deck) > 0) return buildCardSession(deck);
  return { cardIds: deck.cardIds, newCardCount: 0 };
}
