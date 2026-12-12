import { describe, expect, it } from 'vitest';
import type { LoopPunch, ManualDidNotFinish } from '../punch/punch.types';
import type { Runner } from '../runner/runner.types';
import { buildLiveEvents, summariseArchivedEdition } from './archive.core';
import type { RankedRunner, RunnerStatus, Standings } from './ranking.types';

function runner(slug: string): Runner {
  return { editionSlug: 'lepin-2026', slug, displayName: slug, photoKey: null, bib: null };
}

function ranked(slug: string, status: RunnerStatus): RankedRunner {
  return {
    runner: runner(slug),
    rank: 1,
    status,
    lastLoopDurationMs: null,
    lastFinishedAt: null,
  };
}

function standingsOf(entries: readonly RankedRunner[]): Standings {
  return {
    editionSlug: 'lepin-2026',
    computedAt: new Date('2026-09-20T00:00:00Z'),
    raceEnded: true,
    ranked: entries,
    relayRanked: [],
    fastestLap: [],
  };
}

function punch(runnerSlug: string, loopIndex: number, voidedAt: Date | null): LoopPunch {
  return {
    id: `${runnerSlug}-${loopIndex}`,
    editionSlug: 'lepin-2026',
    runnerSlug,
    loopIndex,
    finishedAt: new Date('2026-09-19T06:50:00Z'),
    correctedAt: null,
    voidedAt,
    source: 'admin',
    clientLat: 45.5,
    clientLng: 5.7,
    clientAccuracyM: 10,
    distanceFromCenterM: 3,
    userAgent: 'Safari',
    ranByAccountId: null,
  };
}

// @FollowsBlueprint test-pure-unit
describe('summariseArchivedEdition', () => {
  it('keeps the first five runners as the podium', () => {
    const rankedRunners = ['a', 'b', 'c', 'd', 'e', 'f'].map((slug) =>
      ranked(slug, { kind: 'in-race', lastLoop: 3 }),
    );
    const summary = summariseArchivedEdition(standingsOf(rankedRunners));
    expect(summary.podium.map((entry) => entry.runner.slug)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('counts the deepest loop reached, in race or out', () => {
    const summary = summariseArchivedEdition(
      standingsOf([
        ranked('a', { kind: 'in-race', lastLoop: 12 }),
        ranked('b', { kind: 'dnf', outAtLoop: 15, reason: 'manual' }),
      ]),
    );
    expect(summary.loopCount).toBe(15);
  });

  it('counts every runner but those who did not start as starters', () => {
    const summary = summariseArchivedEdition(
      standingsOf([
        ranked('a', { kind: 'in-race', lastLoop: 12 }),
        ranked('b', { kind: 'dnf', outAtLoop: 4, reason: 'late' }),
        ranked('c', { kind: 'dnf', outAtLoop: 0, reason: 'did-not-start' }),
        ranked('d', { kind: 'dnf', outAtLoop: 2, reason: 'manual' }),
      ]),
    );
    expect(summary.starterCount).toBe(3);
  });

  it('counts the runners still in race at the end as standing', () => {
    const summary = summariseArchivedEdition(
      standingsOf([
        ranked('a', { kind: 'in-race', lastLoop: 15 }),
        ranked('b', { kind: 'in-race', lastLoop: 15 }),
        ranked('c', { kind: 'dnf', outAtLoop: 12, reason: 'late' }),
      ]),
    );
    expect(summary.inRaceCount).toBe(2);
  });

  it('answers zero loops and zero starters for an edition with no runner', () => {
    expect(summariseArchivedEdition(standingsOf([]))).toEqual({
      podium: [],
      loopCount: 0,
      starterCount: 0,
      inRaceCount: 0,
    });
  });
});

describe('buildLiveEvents', () => {
  it('keeps only valid punches and drops the device fields', () => {
    const events = buildLiveEvents(
      [punch('alice', 1, null), punch('bob', 1, new Date('2026-09-19T07:00:00Z'))],
      [],
    );
    expect(events.loopFinishes).toEqual([
      { runnerSlug: 'alice', loopIndex: 1, finishedAt: new Date('2026-09-19T06:50:00Z') },
    ]);
  });

  it('lists each runner put out by an organiser with the time of the decision', () => {
    const manualOut: ManualDidNotFinish = {
      editionSlug: 'lepin-2026',
      runnerSlug: 'carla',
      outAtLoop: 6,
      reason: 'manual',
      decidedAt: new Date('2026-09-19T12:10:00Z'),
    };
    expect(buildLiveEvents([], [manualOut]).runnersOut).toEqual([
      {
        runnerSlug: 'carla',
        outAtLoop: 6,
        reason: 'manual',
        decidedAt: new Date('2026-09-19T12:10:00Z'),
      },
    ]);
  });
});
