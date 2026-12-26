import { DefaultScheduler } from 'ts-fsrs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ReviewEvent } from '@domain/review-event.core';
import {
  buildExampleDeck,
  buildNameDeck,
  EXAMPLE_NAME_CARD,
  EXAMPLE_TRAP_CARD,
} from '@/decks/deck.test-utils';
import type { BuiltDeck, NameCard, TrapCard } from '@/decks/deck.utils';
import {
  countCardsIntroducedOn,
  countDailyCards,
  findDeckProgress,
  isPlanEmpty,
  listDailyCards,
  projectTrainerProgress,
  selectCardSession,
  type TrainerProgress,
} from './daily-plan.core';
import { buildReviewEvent, LAPTOP } from './review.test-utils';
import { type Scheduler, SCHEDULER_CONFIGURATION } from './scheduler.core';

const NOW = new Date('2026-01-10T12:00:00.000Z');
const PARIS_WINTER_OFFSET_MINUTES = 60;
const LONG_AGO = '2026-01-01T08:00:00.000Z';
const THIS_MORNING = '2026-01-10T08:00:00.000Z';

const resources: { scheduler: Scheduler | null } = { scheduler: null };

beforeAll(async () => {
  resources.scheduler = await DefaultScheduler({
    ...SCHEDULER_CONFIGURATION,
    learningSteps: [],
    relearningSteps: [],
  });
});

function buildTrap(cardId: string, deckId = 'albin-countergambit'): TrapCard {
  return { ...EXAMPLE_TRAP_CARD, cardId, deckId };
}

function buildName(cardId: string): NameCard {
  return { ...EXAMPLE_NAME_CARD, cardId };
}

function buildDeckWithTraps(trapIds: readonly string[]): BuiltDeck {
  const deck = buildExampleDeck();
  return { ...deck, cards: [...deck.cards, ...trapIds.map((trapId) => buildTrap(trapId))] };
}

function answerLine(deck: BuiltDeck, moveCount: number, reviewedAt: string): ReviewEvent[] {
  return deck.cards
    .slice(0, moveCount)
    .map((card, index) => buildReviewEvent(100 + index, card.cardId, reviewedAt));
}

interface ProjectionSetup {
  decks: readonly BuiltDeck[];
  events?: readonly ReviewEvent[];
  newCardsPerDay?: number;
  now?: Date;
  utcOffsetMinutes?: number;
}

function project({
  decks,
  events = [],
  newCardsPerDay = 10,
  now = NOW,
  utcOffsetMinutes = 0,
}: ProjectionSetup): TrainerProgress {
  const { scheduler } = resources;
  if (scheduler === null) throw new Error('the scheduler is loaded before the tests');
  return projectTrainerProgress({
    decks,
    events,
    scheduler,
    now,
    utcOffsetMinutes,
    newCardsPerDay,
  });
}

// @FollowsBlueprint test-pure-unit
describe('the plan of a day', () => {
  it('asks a new reader for no line, and shows the first line to learn', () => {
    const deck = buildDeckWithTraps(['trap:a']);
    const { plan, tomorrow, nextLine, deckProgress } = project({ decks: [deck] });
    expect(plan).toEqual({ day: '2026-01-10', lines: [], dueCardIds: [], newCardIds: [] });
    expect(isPlanEmpty(plan)).toBe(true);
    expect(tomorrow).toEqual({ lineCount: 0, cardCount: 0 });
    expect(nextLine).toEqual({ deckId: deck.id, lineName: 'Main line' });
    expect(deckProgress).toHaveLength(1);
    expect(deckProgress[0]).toMatchObject({
      deckId: deck.id,
      learnedLineCount: 0,
      cardIds: ['trap:a'],
      dueCardIds: [],
      newCardIds: ['trap:a'],
    });
    expect(deckProgress[0]?.lines.map((line) => line.lineName)).toEqual([
      'Main line',
      'Lasker Trap',
    ]);
  });

  it('asks a learned line whole once one of its moves is due, and no line half learned', () => {
    const deck = buildExampleDeck();
    const { plan, deckProgress } = project({
      decks: [deck],
      events: answerLine(deck, 5, LONG_AGO),
    });
    expect(plan.lines).toEqual([{ deckId: deck.id, lineName: 'Main line' }]);
    expect(countDailyCards(plan)).toBe(0);
    expect(isPlanEmpty(plan)).toBe(false);
    expect(isPlanEmpty({ ...plan, newCardIds: ['trap:a'] })).toBe(false);
    expect(deckProgress[0]?.learnedLineCount).toBe(1);
  });

  it('does not ask again today a line whose due moves were played this morning', () => {
    const deck = buildExampleDeck();
    const { plan } = project({
      decks: [deck],
      events: [...answerLine(deck, 4, LONG_AGO), ...answerLine(deck, 4, THIS_MORNING)],
    });
    expect(plan.lines).toEqual([]);
  });

  it('says how many lines and cards come tomorrow', () => {
    const deck = buildDeckWithTraps(['trap:a', 'trap:b']);
    const { plan, tomorrow } = project({
      decks: [deck],
      events: [
        ...answerLine(deck, 4, THIS_MORNING).map((event) => ({
          ...event,
          outcome: 'missed' as const,
        })),
        buildReviewEvent(1, 'trap:a', THIS_MORNING, 'missed'),
      ],
      newCardsPerDay: 0,
    });
    expect(plan.lines).toEqual([]);
    expect(tomorrow).toEqual({ lineCount: 1, cardCount: 1 });
  });

  it('reads the day on the device', () => {
    const now = new Date('2026-01-10T23:30:00.000Z');
    const decks = [buildExampleDeck()];
    expect(project({ decks, now }).plan.day).toBe('2026-01-10');
    expect(project({ decks, now, utcOffsetMinutes: PARIS_WINTER_OFFSET_MINUTES }).plan.day).toBe(
      '2026-01-11',
    );
  });

  it('ignores the answers of a deck that is no longer loaded', () => {
    const { plan, tomorrow } = project({
      decks: [buildNameDeck([buildName('name:a')])],
      events: [buildReviewEvent(1, 'trap:removed', LONG_AGO)],
      newCardsPerDay: 1,
    });
    expect(plan.dueCardIds).toEqual([]);
    expect(tomorrow.cardCount).toBe(0);
  });
});

describe('the traps and the names of a day', () => {
  it('takes the traps of a deck once one of its lines is learned, and names at once', () => {
    const started = buildDeckWithTraps(['trap:a']);
    const other: BuiltDeck = { ...buildExampleDeck(), id: 'other', lines: [], cards: [] };
    const untouched = { ...other, cards: [buildTrap('trap:other', 'other')] };
    const decks = [started, untouched, buildNameDeck([buildName('name:a')])];
    expect(project({ decks }).plan.newCardIds).toEqual(['name:a']);
    expect(
      project({ decks, events: answerLine(started, 4, THIS_MORNING) }).plan.newCardIds,
    ).toEqual(['trap:a', 'name:a']);
  });

  it('slips a name after every four traps, move cards left out of the count', () => {
    const deck = buildDeckWithTraps(['trap:a', 'trap:b', 'trap:c', 'trap:d', 'trap:e']);
    const cards = listDailyCards(
      [deck, buildNameDeck([buildName('name:a'), buildName('name:b')])],
      new Set([deck.id]),
    );
    expect(cards.map((card) => card.cardId)).toEqual([
      'trap:a',
      'trap:b',
      'trap:c',
      'trap:d',
      'name:a',
      'trap:e',
      'name:b',
    ]);
  });

  it('asks due cards by due instant then by id, then the new ones up to the limit', () => {
    const names = ['name:d', 'name:c', 'name:b', 'name:a', 'name:new', 'name:later'];
    const { plan } = project({
      decks: [buildNameDeck(names.map(buildName))],
      events: [
        buildReviewEvent(1, 'name:d', '2026-01-01T08:00:00.000Z'),
        buildReviewEvent(2, 'name:c', '2026-01-02T08:00:00.000Z'),
        buildReviewEvent(3, 'name:a', '2026-01-02T08:00:00.000Z'),
        buildReviewEvent(4, 'name:b', THIS_MORNING),
      ],
      newCardsPerDay: 2,
    });
    expect(plan.dueCardIds).toEqual(['name:d', 'name:a', 'name:c']);
    expect(plan.newCardIds).toEqual(['name:new']);
    expect(countDailyCards(plan)).toBe(4);
    expect(isPlanEmpty(plan)).toBe(false);
  });

  it('spends the limit on cards only, never on the moves of a line', () => {
    const deck = buildDeckWithTraps(['trap:a', 'trap:b']);
    const learnedToday = answerLine(deck, 4, THIS_MORNING);
    const input = { decks: [deck], newCardsPerDay: 1 };
    expect(project({ ...input, events: learnedToday }).plan.newCardIds).toEqual(['trap:a']);
    const withTwoTraps = [
      ...learnedToday,
      buildReviewEvent(1, 'trap:a', THIS_MORNING),
      buildReviewEvent(2, 'trap:b', THIS_MORNING),
    ];
    const threeTraps = { decks: [buildDeckWithTraps(['trap:a', 'trap:b', 'trap:c'])] };
    expect(
      project({ ...threeTraps, newCardsPerDay: 1, events: withTwoTraps }).plan.newCardIds,
    ).toEqual([]);
    expect(
      project({ ...threeTraps, newCardsPerDay: 3, events: withTwoTraps }).plan.newCardIds,
    ).toEqual(['trap:c']);
  });
});

describe('the next line to learn', () => {
  it('stays in the deck played last, whatever name card came after', () => {
    const first = buildExampleDeck();
    const second: BuiltDeck = {
      ...first,
      id: 'second',
      cards: first.cards.map((card) => ({ ...card, deckId: 'second', cardId: `2:${card.cardId}` })),
    };
    const names = buildNameDeck([buildName('name:a')]);
    expect(
      project({ decks: [first, second] }).deckProgress.map((deck) =>
        deck.lines.map((line) => line.deckId),
      ),
    ).toEqual([
      [first.id, first.id],
      ['second', 'second'],
    ]);
    const decks = [first, second, names];
    const events = [
      ...answerLine(first, 1, '2026-01-02T08:00:00.000Z'),
      ...answerLine(second, 4, '2026-01-03T08:00:00.000Z').map((event) => ({
        ...event,
        id: event.id.replace('aaaaaaaa', 'bbbbbbbb'),
      })),
      buildReviewEvent(1, 'name:a', '2026-01-04T08:00:00.000Z'),
    ];
    expect(project({ decks, events }).nextLine).toEqual({
      deckId: 'second',
      lineName: 'Lasker Trap',
    });
  });

  it('moves to the first deck with a line left, and to none once all are learned', () => {
    const deck = buildExampleDeck();
    const twin: BuiltDeck = { ...deck, id: 'twin', cards: [], lines: [] };
    const events = answerLine(deck, 6, THIS_MORNING);
    expect(project({ decks: [twin, deck], events }).nextLine).toBeNull();
    const untouched: BuiltDeck = {
      ...deck,
      id: 'untouched',
      side: 'white',
      lines: deck.lines.slice(1),
      cards: [],
    };
    expect(project({ decks: [deck, untouched], events }).nextLine).toEqual({
      deckId: 'untouched',
      lineName: 'Lasker Trap',
    });
  });
});

describe('countCardsIntroducedOn', () => {
  it('counts a card on the day of its first review only, whichever device made it', () => {
    const events = [
      buildReviewEvent(1, 'a', '2026-01-10T08:00:00.000Z'),
      buildReviewEvent(2, 'a', '2026-01-09T08:00:00.000Z', 'recalled', { deviceId: LAPTOP }),
      buildReviewEvent(3, 'b', '2026-01-10T08:00:00.000Z'),
      buildReviewEvent(4, 'b', '2026-01-10T09:00:00.000Z'),
      buildReviewEvent(5, 'c', '2026-01-09T08:00:00.000Z'),
      buildReviewEvent(6, 'c', '2026-01-10T08:00:00.000Z'),
    ];
    expect(countCardsIntroducedOn(events, '2026-01-10')).toBe(1);
    expect(countCardsIntroducedOn(events, '2026-01-09')).toBe(2);
    expect(countCardsIntroducedOn(events, '2026-01-08')).toBe(0);
  });
});

describe('selectCardSession', () => {
  it('asks the cards of the plan from Today', () => {
    const progress = project({
      decks: [buildNameDeck([buildName('name:a'), buildName('name:b')])],
      events: [buildReviewEvent(1, 'name:b', LONG_AGO)],
    });
    expect(selectCardSession(progress, null)).toEqual({
      cardIds: ['name:b', 'name:a'],
      newCardCount: 1,
    });
  });

  it('asks from a deck page all its due and new cards, whatever the daily limit', () => {
    const deck = buildDeckWithTraps(['trap:a', 'trap:b']);
    const progress = project({
      decks: [deck],
      events: [buildReviewEvent(1, 'trap:b', LONG_AGO)],
      newCardsPerDay: 0,
    });
    expect(selectCardSession(progress, deck.id)).toEqual({
      cardIds: ['trap:b', 'trap:a'],
      newCardCount: 1,
    });
  });

  it('plays every card of a deck again when none is due or new', () => {
    const progress = project({
      decks: [buildNameDeck([buildName('name:a'), buildName('name:b')])],
      events: [
        buildReviewEvent(1, 'name:a', THIS_MORNING),
        buildReviewEvent(2, 'name:b', THIS_MORNING),
      ],
    });
    expect(selectCardSession(progress, 'opening-names')).toEqual({
      cardIds: ['name:a', 'name:b'],
      newCardCount: 0,
    });
  });

  it('asks nothing for a deck that is gone', () => {
    const progress = project({ decks: [buildExampleDeck()] });
    expect(findDeckProgress(progress, 'gone')).toBeNull();
    expect(selectCardSession(progress, 'gone')).toEqual({ cardIds: [], newCardCount: 0 });
  });
});
