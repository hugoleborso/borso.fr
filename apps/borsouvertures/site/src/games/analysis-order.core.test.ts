import { describe, expect, it } from 'vitest';
import { ANALYSIS_BATCH_SIZE, listGamesToAnalyse } from './analysis-order.core';
import { buildAnalysis, buildPlayedGame } from './games.test-utils';
import type { TimeClass } from './played-game.types';

function buildGame(timeClass: TimeClass, endedAt: string) {
  return buildPlayedGame({ id: `${timeClass} ${endedAt}`, timeClass, endedAt });
}

// @FollowsBlueprint test-pure-unit
describe('listGamesToAnalyse', () => {
  it('goes week by week, newest first, with bullet last inside a week', () => {
    const ordered = [
      buildGame('bullet', '2026-12-21T00:00:00.000Z'),
      buildGame('daily', '2026-12-20T23:59:59.999Z'),
      buildGame('rapid', '2026-12-16T10:00:00.000Z'),
      buildGame('blitz', '2026-12-14T00:00:00.000Z'),
      buildGame('bullet', '2026-12-20T22:00:00.000Z'),
      buildGame('bullet', '2026-12-15T10:00:00.000Z'),
      buildGame('rapid', '2026-12-13T23:59:59.999Z'),
    ];
    expect(listGamesToAnalyse(ordered.toReversed(), [])).toEqual(ordered);
  });

  it('leaves out the games already analysed', () => {
    const left = buildPlayedGame({ id: 'left' });
    expect(listGamesToAnalyse([buildPlayedGame(), left], [buildAnalysis({ grades: [] })])).toEqual([
      left,
    ]);
  });

  it('takes the games analysed before the grades after the ones never analysed', () => {
    const never = buildGame('bullet', '2026-01-05T00:00:00.000Z');
    const ungraded = buildGame('rapid', '2026-12-21T00:00:00.000Z');
    const analyses = [buildAnalysis({ id: ungraded.id })];
    expect(listGamesToAnalyse([ungraded, never], analyses)).toEqual([never, ungraded]);
  });

  it('is offered 20 games at a time', () => {
    expect(ANALYSIS_BATCH_SIZE).toBe(20);
  });
});
