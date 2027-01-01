import { BUILT_PIECES, type AbsenceSummary } from '@domain/views/live-message.types';
import { describe, expect, it } from 'vitest';
import {
  BUILT_CONCEPTS,
  projectAbsence,
  answerAbsence,
  keepAbsence,
  NO_ABSENCE_KEPT,
} from './absence-sheet.core';

const SUMMARY: AbsenceSummary = {
  reason: 'turn-timer',
  turns: 5,
  dice: null,
  received: { wood: 3, ore: 1 },
  stolen: { wool: 1 },
  built: [{ piece: 'road', count: 2 }],
  points: { before: 3, after: 4 },
};

// @FollowsBlueprint test-pure-unit
describe('projectAbsence', () => {
  it('sums up several turns, without the reason or the dice', () => {
    expect(projectAbsence(SUMMARY)).toEqual({
      turns: 5,
      reason: null,
      dice: null,
      received: { wood: 3, ore: 1 },
      stolen: { wool: 1 },
      built: [{ piece: 'road', count: 2 }],
      isBuiltCrowded: false,
      points: { before: 3, after: 4 },
      isCounted: true,
    });
    expect(projectAbsence({ ...SUMMARY, turns: 2 }).turns).toBe(2);
  });

  it('shows no empty row after several turns that brought nothing', () => {
    const nothing = projectAbsence({ ...SUMMARY, received: { wood: 0 }, stolen: {}, built: [] });
    expect([nothing.received, nothing.stolen, nothing.built]).toEqual([null, null, null]);
    expect(nothing.points).toEqual({ before: 3, after: 4 });
  });

  it('shows the reason, the dice and the cards received for one turn, and nothing more', () => {
    const one = { ...SUMMARY, turns: 1, dice: [4, 5], received: { wood: 1, brick: 1 } } as const;
    expect(projectAbsence(one)).toEqual({
      turns: null,
      reason: 'turn-timer',
      dice: [4, 5],
      received: { wood: 1, brick: 1 },
      stolen: null,
      built: null,
      isBuiltCrowded: false,
      points: null,
      isCounted: false,
    });
    expect(projectAbsence({ ...one, received: {} }).received).toBeNull();
  });

  it('counts the cards of one turn only when a kind comes several times', () => {
    expect(projectAbsence({ ...SUMMARY, turns: 1 }).isCounted).toBe(true);
    expect(projectAbsence({ ...SUMMARY, turns: 1, received: { ore: 1 } }).isCounted).toBe(false);
  });

  it('knows nothing without a summary', () => {
    expect(projectAbsence(null)).toEqual({
      turns: null,
      reason: null,
      dice: null,
      received: null,
      stolen: null,
      built: null,
      isBuiltCrowded: false,
      points: null,
      isCounted: false,
    });
  });
});

describe('BUILT_CONCEPTS', () => {
  it('draws each piece as « Construire » does, and an improvement by its own icon', () => {
    expect(BUILT_PIECES.map((piece) => BUILT_CONCEPTS[piece])).toEqual([
      'action.place-road',
      'action.place-ship',
      'action.place-settlement',
      'action.place-city',
      'action.build-city-wall',
      'action.build-defender',
      'action.improve-city',
    ]);
  });
});

function builtOf(kinds: number) {
  const built = BUILT_PIECES.slice(0, kinds).map((piece) => ({ piece, count: 1 }));
  return projectAbsence({ ...SUMMARY, built });
}

describe('the pieces built while away', () => {
  it('are crowded from the fifth kind', () => {
    expect(builtOf(4).isBuiltCrowded).toBe(false);
    expect(builtOf(5).isBuiltCrowded).toBe(true);
  });
});

describe('the summary kept for a seat', () => {
  const KEPT = { summary: SUMMARY, isAnswered: false };
  const ANSWERED = { summary: SUMMARY, isAnswered: true };

  it('keeps each new summary while the seat is away, and asks again', () => {
    const later = { ...SUMMARY, turns: 6 };
    expect(keepAbsence(NO_ABSENCE_KEPT, SUMMARY, true)).toStrictEqual(KEPT);
    expect(keepAbsence(ANSWERED, later, true)).toStrictEqual({ summary: later, isAnswered: false });
  });

  it('changes nothing on a summary already kept, nor on none', () => {
    expect(keepAbsence(ANSWERED, SUMMARY, true)).toBe(ANSWERED);
    expect(keepAbsence(KEPT, null, true)).toBe(KEPT);
  });

  it('keeps the summary once the seat is back, until it was answered', () => {
    expect(keepAbsence(KEPT, { ...SUMMARY, turns: 6 }, false)).toBe(KEPT);
    expect(keepAbsence(ANSWERED, null, false)).toBe(NO_ABSENCE_KEPT);
  });

  it('remembers an answer given while away, and forgets the summary answered once back', () => {
    expect(answerAbsence(KEPT, true)).toStrictEqual(ANSWERED);
    expect(answerAbsence(KEPT, false)).toStrictEqual({ summary: null, isAnswered: false });
  });
});
