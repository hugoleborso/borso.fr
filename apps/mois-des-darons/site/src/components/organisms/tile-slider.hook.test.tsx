import type { BoardComponent } from '@domain/board.types';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildNumber, buildText } from '../../../../test/board-content-utils';
import { buildBoardData } from '../../../../test/board-data-utils';
import { useTileSlider } from './tile-slider.hook';

const DATA = buildBoardData();
const SLID = buildNumber({ slider: { dimension: 'day', mode: 'until' } });

function openTile(component: BoardComponent) {
  return renderHook(() => useTileSlider(component, DATA)).result;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

// @FollowsBlueprint test-hook-probe
describe('useTileSlider', () => {
  it('draws the last stop of its course, then the one a finger picks', () => {
    const slider = openTile(SLID);
    expect(slider.current.course?.positions).toEqual(DATA.days);
    expect(slider.current.drawnPosition).toBe(4);
    act(() => {
      slider.current.play.moveTo(2);
    });
    expect(slider.current.drawnPosition).toBe(2);
  });

  it('plays at the pace of its course', () => {
    const slider = openTile(SLID);
    act(() => {
      slider.current.play.togglePlay();
    });
    act(() => {
      vi.advanceTimersByTime(999);
    });
    expect(slider.current.drawnPosition).toBe(0);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(slider.current.drawnPosition).toBe(1);
  });

  it('has a single stop where nothing slides', () => {
    const slider = openTile(buildText());
    expect(slider.current.course).toBeNull();
    expect(slider.current.play.lastPosition).toBe(0);
    expect(slider.current.drawnPosition).toBe(0);
  });
});
