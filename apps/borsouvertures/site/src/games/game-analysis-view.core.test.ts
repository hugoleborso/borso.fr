import { describe, expect, it } from 'vitest';
import type { GameAnalysisProgress } from './game-analysis.types';
import {
  selectAnalysisShare,
  selectGamePosition,
  selectGameShare,
} from './game-analysis-view.core';

function buildProgress(change: Partial<GameAnalysisProgress>): GameAnalysisProgress {
  return {
    status: 'running',
    gameId: 'a',
    doneGames: 1,
    totalGames: 4,
    donePositions: 20,
    totalPositions: 40,
    ...change,
  };
}

// @FollowsBlueprint test-pure-unit
describe('the progress of an analysis', () => {
  it('counts the games done and the part read of the current one', () => {
    expect(selectAnalysisShare(buildProgress({}))).toBe(0.375);
    expect(selectAnalysisShare(buildProgress({ totalPositions: 0 }))).toBe(0.25);
    expect(selectAnalysisShare(buildProgress({ totalGames: 0 }))).toBe(0);
  });

  it('never goes past the end', () => {
    expect(selectAnalysisShare(buildProgress({ doneGames: 4, donePositions: 40 }))).toBe(1);
  });

  it('reads the share of the current game alone', () => {
    expect(selectGameShare(buildProgress({}))).toBe(0.5);
    expect(selectGameShare(buildProgress({ donePositions: 1, totalPositions: 0 }))).toBe(0);
  });

  it('numbers the current game from one to the last', () => {
    expect(selectGamePosition(buildProgress({}))).toBe(2);
    expect(selectGamePosition(buildProgress({ doneGames: 4 }))).toBe(4);
  });
});
