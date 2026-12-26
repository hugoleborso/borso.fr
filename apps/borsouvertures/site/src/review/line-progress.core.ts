import type { CalendarDay } from '@domain/calendar-day.core';
import type { CardId, ReviewEvent } from '@domain/review-event.core';
import type { BuiltDeck, BuiltDeckLine, MoveCard } from '@/decks/deck.utils';
import {
  buildMoveCardFinder,
  type FindMoveCard,
  listReaderPositionKeys,
} from '@/decks/line-moves.core';
import { readDueInstant } from './due.core';
import type { CardState } from './scheduler.core';

export interface LineRef {
  deckId: string;
  lineName: string;
}

export interface LineProgress extends LineRef {
  isLearned: boolean;
  dueCardIds: CardId[];
  askedFromDay: CalendarDay | null;
  lastPlayedAt: string;
}

export interface LineProgressInput {
  decks: readonly BuiltDeck[];
  events: readonly ReviewEvent[];
  states: ReadonlyMap<CardId, CardState>;
  day: CalendarDay;
  utcOffsetMinutes: number;
}

export type DeckActionKind = 'learn' | 'review';

export interface DeckAction {
  kind: DeckActionKind;
  lines: LineRef[];
}

const NEVER = '';
const NO_DAY_YET: CalendarDay = '9999-12-31';

function readLastAnswers(events: readonly ReviewEvent[]): ReadonlyMap<CardId, string> {
  const oldestFirst = events.toSorted((left, right) =>
    left.reviewedAt.localeCompare(right.reviewedAt, 'en'),
  );
  return new Map(oldestFirst.map((event) => [event.cardId, event.reviewedAt]));
}

function listLineCards(
  deck: BuiltDeck,
  line: BuiltDeckLine,
  findMoveCard: FindMoveCard,
): (MoveCard | null)[] {
  return listReaderPositionKeys(deck, line).map((key) => findMoveCard(deck.id, key));
}

function isCard(card: MoveCard | null): card is MoveCard {
  return card !== null;
}

function readAskedFromDay(unansweredCards: readonly MoveCard[]): CalendarDay | null {
  const days = unansweredCards.map((card) => card.dueFromDay ?? null).filter((day) => day !== null);
  return days.toSorted().at(-1) ?? null;
}

// @FollowsBlueprint core-view-projection
export function projectLineProgress(input: LineProgressInput): LineProgress[] {
  const { decks, states, day, utcOffsetMinutes } = input;
  const findMoveCard = buildMoveCardFinder(decks);
  const lastAnswerByCard = readLastAnswers(input.events);
  return decks.flatMap((deck) =>
    deck.lines.map((line) => {
      const readerMoves = listLineCards(deck, line, findMoveCard);
      const cards = readerMoves.filter(isCard);
      const [oldestLastAnswer = NEVER] = readerMoves
        .map((card) => (card === null ? NEVER : (lastAnswerByCard.get(card.cardId) ?? NEVER)))
        .toSorted();
      return {
        deckId: deck.id,
        lineName: line.name,
        isLearned: oldestLastAnswer !== NEVER,
        dueCardIds: cards
          .map((card) => card.cardId)
          .filter((cardId) => readDueInstant(states.get(cardId), day, utcOffsetMinutes) !== null),
        askedFromDay: readAskedFromDay(cards.filter((card) => !lastAnswerByCard.has(card.cardId))),
        lastPlayedAt: oldestLastAnswer,
      };
    }),
  );
}

function buildLineRef({ deckId, lineName }: LineRef): LineRef {
  return { deckId, lineName };
}

export function isSameLine(left: LineRef, right: LineRef): boolean {
  return left.deckId === right.deckId && left.lineName === right.lineName;
}

function listCoveringLines(learnedLines: readonly LineProgress[]): LineRef[] {
  const [best] = learnedLines.toSorted(
    (left, right) => right.dueCardIds.length - left.dueCardIds.length,
  );
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, isSameLine never matches an entry that is not a line.
  if (best === undefined || best.dueCardIds.length === 0) return [];
  const covered = new Set(best.dueCardIds);
  const withoutCovered = learnedLines.map((line) => ({
    ...line,
    dueCardIds: line.dueCardIds.filter((cardId) => !covered.has(cardId)),
  }));
  return [best, ...listCoveringLines(withoutCovered)];
}

export function selectLinesToReview(lines: readonly LineProgress[], day: CalendarDay): LineRef[] {
  const covering = listCoveringLines(lines.filter((line) => line.isLearned));
  return lines
    .filter((line) => {
      const isAskedForTheFirstTime = (line.askedFromDay ?? NO_DAY_YET) <= day;
      return isAskedForTheFirstTime || covering.some((chosen) => isSameLine(chosen, line));
    })
    .map(buildLineRef);
}

export function selectNextLineToLearn(lines: readonly LineProgress[]): LineRef | null {
  const next = lines.find((line) => !line.isLearned);
  return next === undefined ? null : buildLineRef(next);
}

export function recordFinishedLine(finishedLines: readonly LineRef[], line: LineRef): LineRef[] {
  return [...finishedLines.filter((finished) => !isSameLine(finished, line)), line];
}

function selectLinePlayedLongestAgo(
  lines: readonly LineProgress[],
  finishedLines: readonly LineRef[],
): LineRef[] {
  const readRank = (line: LineRef): number =>
    finishedLines.findIndex((finished) => isSameLine(finished, line));
  return lines
    .toSorted(
      (left, right) =>
        readRank(left) - readRank(right) ||
        left.lastPlayedAt.localeCompare(right.lastPlayedAt, 'en'),
    )
    .slice(0, 1)
    .map(buildLineRef);
}

export function selectDeckAction(
  lines: readonly LineProgress[],
  day: CalendarDay,
  finishedLines: readonly LineRef[],
): DeckAction {
  const next = selectNextLineToLearn(lines);
  if (next !== null) return { kind: 'learn', lines: [next] };
  const due = selectLinesToReview(lines, day);
  if (due.length > 0) return { kind: 'review', lines: due };
  return { kind: 'review', lines: selectLinePlayedLongestAgo(lines, finishedLines) };
}

export function selectLinesAfter(ended: LineRef, nextLines: readonly LineRef[]): LineRef[] {
  return nextLines.filter((line) => !isSameLine(line, ended));
}

export function selectCardIdsToStore(
  cardIds: readonly CardId[],
  events: readonly ReviewEvent[],
  today: CalendarDay,
): ReadonlySet<CardId> {
  const answeredToday = new Set(
    events.filter((event) => event.calendarDay === today).map((event) => event.cardId),
  );
  return new Set(cardIds.filter((cardId) => !answeredToday.has(cardId)));
}
