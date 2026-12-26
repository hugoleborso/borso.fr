import { describe, expect, it } from 'vitest';
import { keepAnsweredBlunders } from './answered-blunders.core';
import { buildAnalysis, buildBlunder } from './games.test-utils';

const FOUND = buildAnalysis({ analysedAt: '2026-12-26T08:00:00.000Z', grades: [] });
const NONE_ANSWERED = new Set<never>();

// @FollowsBlueprint test-pure-unit
describe('keepAnsweredBlunders', () => {
  it('keeps a first analysis as found', () => {
    expect(keepAnsweredBlunders(undefined, FOUND, NONE_ANSWERED)).toBe(FOUND);
  });

  it('keeps an answered blunder the new analysis no longer finds, in the order of the game', () => {
    const previous = buildAnalysis({
      blunders: [buildBlunder({ ply: 3 }), buildBlunder({ ply: 7 }), buildBlunder({ ply: 9 })],
    });
    const answered = new Set([
      'blunder:chesscom-live-1001-3',
      'blunder:chesscom-live-1001-9',
    ] as const);
    const kept = keepAnsweredBlunders(previous, FOUND, answered);
    expect(kept.blunders.map(({ ply }) => ply)).toEqual([3, 5, 9]);
    expect(kept.grades).toEqual([]);
  });

  it('gives the words of a miss to an answered blunder found again as one', () => {
    const found = { ...FOUND, blunders: [buildBlunder({ kind: 'miss' })] };
    const answered = new Set(['blunder:chesscom-live-1001-5'] as const);
    expect(keepAnsweredBlunders(buildAnalysis(), found, answered).blunders).toEqual([
      buildBlunder({ kind: 'miss' }),
    ]);
  });

  it('keeps the date of the first analysis', () => {
    const previous = buildAnalysis();
    expect(keepAnsweredBlunders(previous, FOUND, NONE_ANSWERED).analysedAt).toBe(
      previous.analysedAt,
    );
  });
});
