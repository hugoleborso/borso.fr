import { describe, expect, it } from 'vitest';
import type { RankedRunnerDto, RunnerStatusDto } from '../../lib/race.types';
import {
  currentLoopIndex,
  loopStartMs,
  MINIMUM_BAR_FRACTION,
  projectLoopArrival,
  summariseRunnerSplits,
} from './runner-splits.core';

const TIMING = { startsAt: '2027-05-01T08:00:00.000Z', intervalMinutes: 60 };
const MINUTE = 60_000;

function finished(loopIndex: number, minutesIntoLoop: number, voidedAt: string | null = null) {
  return {
    loopIndex,
    finishedAt: new Date(loopStartMs(TIMING, loopIndex) + minutesIntoLoop * MINUTE).toISOString(),
    voidedAt,
  };
}

function entry(status: RunnerStatusDto, lastLoopDurationMs: number | null): RankedRunnerDto {
  return {
    runner: {
      editionSlug: 'lepin-2027',
      slug: 'camille',
      displayName: 'Camille',
      photoKey: null,
      bib: 17,
    },
    rank: 1,
    status,
    lastLoopDurationMs,
    lastFinishedAt: null,
  };
}

// @FollowsBlueprint test-pure-unit
describe('summariseRunnerSplits', () => {
  it('answers no split, no best and no average before the first loop', () => {
    expect(summariseRunnerSplits(TIMING, [])).toEqual({
      splits: [],
      bestMs: null,
      averageMs: null,
    });
  });

  it('times each loop from its own start, newest first, and skips voided punches', () => {
    const summary = summariseRunnerSplits(TIMING, [
      finished(1, 50),
      finished(2, 40),
      finished(3, 30, '2027-05-01T10:40:00.000Z'),
    ]);
    expect(summary.splits.map((split) => [split.loopIndex, split.durationMs])).toEqual([
      [2, 40 * MINUTE],
      [1, 50 * MINUTE],
    ]);
    expect(summary.bestMs).toBe(40 * MINUTE);
    expect(summary.averageMs).toBe(45 * MINUTE);
  });

  it('draws the best loop full width and a loop at the limit at the minimum width', () => {
    const summary = summariseRunnerSplits(TIMING, [finished(1, 40), finished(2, 60)]);
    expect(summary.splits.map((split) => [split.isBest, split.barFraction])).toEqual([
      [false, MINIMUM_BAR_FRACTION],
      [true, 1],
    ]);
  });

  it('draws a loop halfway between the best and the limit halfway between both widths', () => {
    const summary = summariseRunnerSplits(TIMING, [finished(1, 40), finished(2, 50)]);
    expect(summary.splits[0]?.barFraction).toBeCloseTo(
      MINIMUM_BAR_FRACTION + (1 - MINIMUM_BAR_FRACTION) / 2,
    );
  });

  it('keeps the bar inside its bounds for a loop longer than the interval', () => {
    const summary = summariseRunnerSplits(TIMING, [finished(1, 40), finished(2, 70)]);
    expect(summary.splits[0]?.barFraction).toBe(MINIMUM_BAR_FRACTION);
  });

  it('draws every bar full width when the best loop takes the whole interval', () => {
    const summary = summariseRunnerSplits(TIMING, [finished(1, 60)]);
    expect(summary.splits[0]?.barFraction).toBe(1);
  });
});

describe('currentLoopIndex', () => {
  it('counts the loop running now, and the first one before the start', () => {
    expect(currentLoopIndex(TIMING, new Date('2027-05-01T07:00:00.000Z').getTime())).toBe(1);
    expect(currentLoopIndex(TIMING, new Date('2027-05-01T10:15:00.000Z').getTime())).toBe(3);
  });

  it('reads a zero interval as the shortest one allowed', () => {
    const timing = { startsAt: TIMING.startsAt, intervalMinutes: 0 };
    expect(currentLoopIndex(timing, new Date('2027-05-01T08:02:30.000Z').getTime())).toBe(3);
  });
});

describe('projectLoopArrival', () => {
  const nowMs = new Date('2027-05-01T10:15:00.000Z').getTime();

  it('projects the arrival from the last loop time and the margin before the next top', () => {
    expect(
      projectLoopArrival(TIMING, entry({ kind: 'in-race', lastLoop: 2 }, 45 * MINUTE), nowMs),
    ).toEqual({
      arrivalMs: new Date('2027-05-01T10:45:00.000Z').getTime(),
      marginMs: 15 * MINUTE,
    });
  });

  it('uses the whole interval when the runner has no loop time yet', () => {
    expect(
      projectLoopArrival(TIMING, entry({ kind: 'in-race', lastLoop: 2 }, null), nowMs)?.marginMs,
    ).toBe(0);
  });

  it('projects nothing for a runner resting at the corral or out', () => {
    expect(projectLoopArrival(TIMING, entry({ kind: 'in-race', lastLoop: 3 }, MINUTE), nowMs)).toBe(
      null,
    );
    expect(
      projectLoopArrival(
        TIMING,
        entry({ kind: 'dnf', outAtLoop: 2, reason: 'manual' }, MINUTE),
        nowMs,
      ),
    ).toBeNull();
  });
});
