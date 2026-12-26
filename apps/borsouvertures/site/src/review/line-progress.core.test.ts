import { describe, expect, it } from 'vitest';
import type { ReviewEvent } from '@domain/review-event.core';
import { buildExampleDeck } from '@/decks/deck.test-utils';
import type { BuiltDeck } from '@/decks/deck.utils';
import {
  isSameLine,
  type LineProgress,
  type LineRef,
  selectCardIdsToStore,
  projectLineProgress,
  recordFinishedLine,
  selectDeckAction,
  selectLinesAfter,
  selectLinesToReview,
  selectNextLineToLearn,
} from './line-progress.core';
import { buildReviewEvent } from './review.test-utils';
import type { CardState } from './scheduler.core';

const TODAY = '2026-01-10';

function buildLine(lineName: string, overrides: Partial<LineProgress> = {}): LineProgress {
  return {
    deckId: 'deck',
    lineName,
    isLearned: true,
    dueCardIds: [],
    askedFromDay: null,
    lastPlayedAt: '2026-01-01T08:00:00.000Z',
    ...overrides,
  };
}

function listNames(lines: readonly { lineName: string }[]): string[] {
  return lines.map((line) => line.lineName);
}

function listCardIds(deck: BuiltDeck): string[] {
  return deck.cards.map((card) => card.cardId);
}

function buildStates(cardIds: readonly string[], dueAt: string): Map<string, CardState> {
  return new Map(
    cardIds.map((cardId) => [cardId, { cardId, dueAt, stability: 2, difficulty: 2, lapses: 0 }]),
  );
}

function projectExample(
  deck: BuiltDeck,
  events: readonly ReviewEvent[],
  states: ReadonlyMap<string, CardState> = new Map(),
): LineProgress[] {
  return projectLineProgress({ decks: [deck], events, states, day: TODAY, utcOffsetMinutes: 0 });
}

// @FollowsBlueprint test-pure-unit
describe('projectLineProgress', () => {
  it('says a line is learned once each of its moves was answered, right or wrong', () => {
    const deck = buildExampleDeck();
    const events = listCardIds(deck)
      .slice(0, 4)
      .map((cardId, index) =>
        buildReviewEvent(
          index,
          cardId,
          `2026-01-0${index + 1}T08:00:00.000Z`,
          index === 0 ? 'missed' : 'recalled',
        ),
      );
    expect(projectExample(deck, events)).toEqual([
      {
        deckId: deck.id,
        lineName: 'Main line',
        isLearned: true,
        dueCardIds: [],
        askedFromDay: null,
        lastPlayedAt: '2026-01-01T08:00:00.000Z',
      },
      {
        deckId: deck.id,
        lineName: 'Lasker Trap',
        isLearned: false,
        dueCardIds: [],
        askedFromDay: null,
        lastPlayedAt: '',
      },
    ]);
    expect(projectExample(deck, events.slice(1))[0]?.isLearned).toBe(false);
  });

  it('dates a line by the last answer of the move answered longest ago, in any log order', () => {
    const deck = buildExampleDeck();
    const cardIds = listCardIds(deck).slice(0, 4);
    const [firstId = ''] = cardIds;
    const events = [
      buildReviewEvent(9, firstId, '2026-01-09T08:00:00.000Z'),
      ...cardIds.map((cardId, index) =>
        buildReviewEvent(index, cardId, `2026-01-0${index + 1}T08:00:00.000Z`),
      ),
    ];
    expect(projectExample(deck, events)[0]?.lastPlayedAt).toBe('2026-01-02T08:00:00.000Z');
  });

  it('lists the due moves of a line, shared ones in each line that plays them', () => {
    const deck = buildExampleDeck();
    const cardIds = listCardIds(deck);
    const states = new Map([
      ...buildStates(cardIds.slice(0, 1), '2026-01-10T08:00:00.000Z'),
      ...buildStates(cardIds.slice(3, 4), '2026-01-09T08:00:00.000Z'),
      ...buildStates(cardIds.slice(4), '2026-01-11T08:00:00.000Z'),
    ]);
    expect(projectExample(deck, [], states).map((line) => line.dueCardIds)).toEqual([
      [cardIds[0], cardIds[3]],
      [cardIds[0]],
    ]);
  });

  it('asks an added line from the latest day its unanswered moves wait for', () => {
    const base = buildExampleDeck();
    const days = ['2026-01-10', '2026-01-12', '2026-01-11', '2026-01-09'];
    const deck: BuiltDeck = {
      ...base,
      lines: base.lines.slice(0, 1),
      cards: base.cards.flatMap((card, index) => {
        const dueFromDay = days[index];
        return card.kind === 'move' && dueFromDay !== undefined ? [{ ...card, dueFromDay }] : [];
      }),
    };
    const cardIds = listCardIds(deck);
    const [, secondId = ''] = cardIds;
    expect(projectExample(deck, [])[0]?.askedFromDay).toBe('2026-01-12');
    const answered = [buildReviewEvent(1, secondId, '2026-01-10T08:00:00.000Z')];
    expect(projectExample(deck, answered)[0]?.askedFromDay).toBe('2026-01-11');
    const last = deck.cards[3];
    if (last?.kind !== 'move') throw new Error('the example deck holds four move cards');
    const { dueFromDay: _dueFromDay, ...undated } = last;
    const mixed = { ...deck, cards: [...deck.cards.slice(0, 3), undated] };
    expect(projectExample(mixed, answered)[0]?.askedFromDay).toBe('2026-01-11');
    const allAnswered = cardIds.map((cardId, index) =>
      buildReviewEvent(index, cardId, '2026-01-10T08:00:00.000Z'),
    );
    expect(projectExample(deck, allAnswered)[0]?.askedFromDay).toBeNull();
  });

  it('does not call a line learned when no card holds one of its moves', () => {
    const base = buildExampleDeck();
    const deck = { ...base, lines: base.lines.slice(0, 1), cards: base.cards.slice(0, 3) };
    const events = listCardIds(deck).map((cardId, index) =>
      buildReviewEvent(index, cardId, '2026-01-09T08:00:00.000Z'),
    );
    expect(projectExample(deck, events)[0]).toMatchObject({ isLearned: false, lastPlayedAt: '' });
  });
});

describe('selectLinesToReview', () => {
  it('covers the due moves with the fewest lines, in the order of the deck', () => {
    const lines = [
      buildLine('one', { dueCardIds: ['a'] }),
      buildLine('two', { dueCardIds: ['b', 'c'] }),
      buildLine('three', { dueCardIds: ['a', 'b', 'd'] }),
      buildLine('four', { dueCardIds: [] }),
    ];
    expect(selectLinesToReview(lines, TODAY)).toEqual([
      { deckId: 'deck', lineName: 'two' },
      { deckId: 'deck', lineName: 'three' },
    ]);
  });

  it('leaves out a line not learned, whose shared moves a learned one covers', () => {
    const lines = [
      buildLine('new', { isLearned: false, dueCardIds: ['a', 'b'] }),
      buildLine('known', { dueCardIds: ['a'] }),
    ];
    expect(listNames(selectLinesToReview(lines, TODAY))).toEqual(['known']);
    expect(selectLinesToReview(lines.slice(0, 1), TODAY)).toEqual([]);
  });

  it('asks an added line from its day on, though it is not learned', () => {
    const lines = [
      buildLine('today', { isLearned: false, askedFromDay: TODAY }),
      buildLine('tomorrow', { isLearned: false, askedFromDay: '2026-01-11' }),
      buildLine('missed day', { isLearned: false, askedFromDay: '2026-01-08' }),
    ];
    expect(listNames(selectLinesToReview(lines, TODAY))).toEqual(['today', 'missed day']);
  });

  it('tells two decks with a line of the same name apart', () => {
    const left = { deckId: 'left', lineName: 'Main line' };
    expect(isSameLine(left, { ...left })).toBe(true);
    expect(isSameLine(left, { ...left, deckId: 'right' })).toBe(false);
    expect(isSameLine(left, { ...left, lineName: 'Other' })).toBe(false);
  });
});

describe('what a deck proposes', () => {
  it('learns the first line not learned', () => {
    const lines = [
      buildLine('known', { dueCardIds: ['a'] }),
      buildLine('next', { isLearned: false }),
      buildLine('later', { isLearned: false }),
    ];
    const next = { deckId: 'deck', lineName: 'next' };
    expect(selectNextLineToLearn(lines)).toEqual(next);
    expect(selectDeckAction(lines, TODAY, [])).toEqual({ kind: 'learn', lines: [next] });
  });

  it('reviews the due lines once all are learned', () => {
    const lines = [
      buildLine('rested', { lastPlayedAt: '2025-01-01T08:00:00.000Z' }),
      buildLine('due', { dueCardIds: ['a'] }),
    ];
    expect(selectNextLineToLearn(lines)).toBeNull();
    expect(selectDeckAction(lines, TODAY, [])).toEqual({
      kind: 'review',
      lines: [{ deckId: 'deck', lineName: 'due' }],
    });
  });

  it('reviews the line played longest ago when none is due', () => {
    const lines = [
      buildLine('recent', { lastPlayedAt: '2026-01-09T08:00:00.000Z' }),
      buildLine('oldest', { lastPlayedAt: '2026-01-02T08:00:00.000Z' }),
      buildLine('middle', { lastPlayedAt: '2026-01-05T08:00:00.000Z' }),
    ];
    expect(selectDeckAction(lines, TODAY, [])).toEqual({
      kind: 'review',
      lines: [{ deckId: 'deck', lineName: 'oldest' }],
    });
  });
});

describe('the lines finished in this app session', () => {
  const refs = ['a', 'b', 'c'].map((lineName) => ({ deckId: 'deck', lineName }));
  const lines = refs.map((ref) => buildLine(ref.lineName));

  it('offers each line once when a whole deck was played today', () => {
    let finishedLines: LineRef[] = [];
    const offered: string[] = [];
    for (let start = 0; start < lines.length * 2; start += 1) {
      const action = selectDeckAction(lines, TODAY, finishedLines);
      offered.push(...listNames(action.lines));
      for (const line of action.lines) finishedLines = recordFinishedLine(finishedLines, line);
    }
    expect(offered).toEqual(['a', 'b', 'c', 'a', 'b', 'c']);
  });

  it('counts a finished pass as a later play than any stored answer', () => {
    const stale = buildLine('a', { lastPlayedAt: '2020-01-01T08:00:00.000Z' });
    const others = lines.slice(1);
    const { lines: next } = selectDeckAction([stale, ...others], TODAY, refs.slice(0, 1));
    expect(listNames(next)).toEqual(['b']);
  });

  it('keeps one entry per line, at its latest pass', () => {
    expect(listNames(recordFinishedLine(refs, { deckId: 'deck', lineName: 'a' }))).toEqual([
      'b',
      'c',
      'a',
    ]);
  });

  it('never goes on to the line that just ended', () => {
    const ended = { deckId: 'deck', lineName: 'b' };
    expect(listNames(selectLinesAfter(ended, refs))).toEqual(['a', 'c']);
    expect(selectLinesAfter(ended, [ended])).toEqual([]);
  });
});

describe('selectCardIdsToStore', () => {
  it('drops the moves already answered today, and keeps the ones of another day', () => {
    const events = [
      buildReviewEvent(1, 'a', '2026-01-10T08:00:00.000Z'),
      buildReviewEvent(2, 'b', '2026-01-09T08:00:00.000Z'),
    ];
    expect(selectCardIdsToStore(['a', 'b', 'c'], events, TODAY)).toEqual(new Set(['b', 'c']));
  });
});
