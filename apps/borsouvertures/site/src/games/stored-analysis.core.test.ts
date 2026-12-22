import { describe, expect, it } from 'vitest';
import { buildAnalysis, buildBlunder } from './games.test-utils';
import { listValidAnalyses } from './stored-analysis.core';

// @FollowsBlueprint test-pure-unit
describe('listValidAnalyses', () => {
  it('keeps an analysis with or without a blunder', () => {
    const quiet = buildAnalysis({ id: 'quiet', blunders: [] });
    const promoted = buildAnalysis({ blunders: [buildBlunder({ ply: 0, bestUci: 'a7a8q' })] });
    expect(listValidAnalyses([quiet, promoted])).toEqual([quiet, promoted]);
  });

  it('keeps the two ends of the winning chances', () => {
    const analysis = buildAnalysis({
      blunders: [buildBlunder({ winningPercentBefore: 100, winningPercentAfter: 0 })],
    });
    expect(listValidAnalyses([analysis])).toEqual([analysis]);
  });

  it.each([
    { playedUci: 'a7a8k' },
    { ply: -1 },
    { ply: 1.5 },
    { playedUci: 'e2e9' },
    { bestUci: 'xe2e4' },
    { bestUci: 'e2e4 ' },
    { acceptedUci: ['nothing'] },
    { winningPercentBefore: 100.1 },
    { winningPercentAfter: -0.1 },
  ])('drops an analysis whose blunder holds %o', (change) => {
    const broken = buildAnalysis({ blunders: [buildBlunder(change)] });
    expect(listValidAnalyses([broken, buildAnalysis(), null])).toEqual([buildAnalysis()]);
  });

  it('drops an analysis without a date', () => {
    expect(listValidAnalyses([buildAnalysis({ analysedAt: 'soon' })])).toEqual([]);
  });
});
