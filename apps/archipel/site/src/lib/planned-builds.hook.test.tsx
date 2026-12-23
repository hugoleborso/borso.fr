// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { buildFixtureView } from '@site/components/organisms/board-fixtures.core';
import { afterEach, describe, expect, it } from 'vitest';
import type { SeatView } from '@domain/views/seat-view.types';
import { useBuildPlanning } from './planned-builds.hook';

const MIDGAME = buildFixtureView('base', 'midgame');
const WAITING: SeatView = {
  ...MIDGAME,
  viewer: { kind: 'seat', seat: MIDGAME.turn?.seat === 0 ? 1 : 0 },
};

// @FollowsBlueprint test-hook-probe
describe('useBuildPlanning', () => {
  afterEach(cleanup);

  it('plans a build on the turn of another player, shows its spots, then drops it', () => {
    const { result } = renderHook(() => useBuildPlanning('planned', WAITING, 'road'));
    expect(result.current.isPlanning).toBe(true);
    expect(result.current.plans).toEqual([]);
    expect(result.current.canPlan('road')).toBe(true);
    expect(result.current.canPlan('development-card')).toBe(false);
    const blank = { ...WAITING, legalActions: [] };
    const [road] = result.current.showTargets(blank).legalActions;
    if (road === undefined) throw new Error('no spot');
    act(() => {
      result.current.toggle(road);
    });
    expect(result.current.plans).toHaveLength(1);
    act(() => {
      result.current.toggle(road);
    });
    expect(result.current.plans).toEqual([]);
  });
});
