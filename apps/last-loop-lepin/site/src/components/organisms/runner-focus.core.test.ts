import { describe, expect, it } from 'vitest';
import { i18next } from '../../i18n/i18n';
import type { RankedRunnerDto, RunnerStatusDto } from '../../lib/race.types';
import {
  buildRunnerFocus,
  listFollowedRunners,
  listRunnerNames,
  type RunnerFocusInputs,
  selectFocusedRunner,
  selectRunnerToPunch,
  selectFocusRankLabel,
  selectFocusWhereLabel,
} from './runner-focus.core';

const STARTS_AT = '2027-05-01T08:00:00.000Z';
const HOUR_MS = 3_600_000;
const STARTS_AT_MS = new Date(STARTS_AT).getTime();

function entry(slug: string, status: RunnerStatusDto, lastLoopDurationMs: number | null = null) {
  const ranked: RankedRunnerDto = {
    runner: { editionSlug: 'lepin-2027', slug, displayName: slug, photoKey: null, bib: 1 },
    rank: 1,
    status,
    lastLoopDurationMs,
    lastFinishedAt: null,
  };
  return ranked;
}

const LEADER = entry('leader', { kind: 'in-race', lastLoop: 2 });
const OUT_FOLLOWED = entry('out', { kind: 'dnf', outAtLoop: 1, reason: 'late' });
const RUNNING_FOLLOWED = entry('running', { kind: 'in-race', lastLoop: 2 });

// @FollowsBlueprint test-pure-unit
describe('selectFocusedRunner', () => {
  const ranked = [LEADER, OUT_FOLLOWED, RUNNING_FOLLOWED];

  it('keeps the runner the spectator chose', () => {
    expect(selectFocusedRunner(ranked, new Set(['running']), 'out', 'running')).toBe(OUT_FOLLOWED);
  });

  it('opens on the signed-in runner, or their relay team, until the spectator picks another', () => {
    expect(selectFocusedRunner(ranked, new Set(['running']), null, 'out')).toBe(OUT_FOLLOWED);
    expect(selectFocusedRunner(ranked, new Set(['running']), 'gone', 'out')).toBe(OUT_FOLLOWED);
  });

  it('skips an own runner missing from the standings', () => {
    expect(selectFocusedRunner(ranked, new Set(['running']), null, 'gone')).toBe(RUNNING_FOLLOWED);
  });

  it('falls back to the first followed runner still in the race', () => {
    expect(selectFocusedRunner(ranked, new Set(['out', 'running']), 'gone', null)).toBe(
      RUNNING_FOLLOWED,
    );
  });

  it('falls back to a followed runner who is out when none is running', () => {
    expect(selectFocusedRunner(ranked, new Set(['out']), null, null)).toBe(OUT_FOLLOWED);
  });

  it('falls back to the leader, then to nobody', () => {
    expect(selectFocusedRunner(ranked, new Set(), null, null)).toBe(LEADER);
    expect(selectFocusedRunner([], new Set(), null, null)).toBeNull();
  });
});

describe('selectRunnerToPunch', () => {
  const ranked = [LEADER, OUT_FOLLOWED, RUNNING_FOLLOWED];

  it('gives an organiser the runner in focus', () => {
    const organiser = { isOrganiser: true, ownKey: 'running' };
    expect(selectRunnerToPunch(ranked, LEADER, organiser)).toBe(LEADER);
  });

  it('gives a runner their own bib whoever is in focus', () => {
    const runner = { isOrganiser: false, ownKey: 'running' };
    expect(selectRunnerToPunch(ranked, LEADER, runner)).toBe(RUNNING_FOLLOWED);
    expect(selectRunnerToPunch(ranked, null, runner)).toBe(RUNNING_FOLLOWED);
  });

  it('gives a spectator nobody', () => {
    const spectator = { isOrganiser: false, ownKey: null };
    expect(selectRunnerToPunch(ranked, LEADER, spectator)).toBeNull();
  });
});

describe('listRunnerNames', () => {
  it('names each runner in the order asked, and keeps the address of one who left the list', () => {
    const named = [LEADER, RUNNING_FOLLOWED].map((ranked) => ({
      ...ranked,
      runner: { ...ranked.runner, displayName: `${ranked.runner.slug} Martin` },
    }));

    expect(listRunnerNames(named, ['running', 'gone', 'leader'])).toEqual([
      'running Martin',
      'gone',
      'leader Martin',
    ]);
  });
});

describe('listFollowedRunners', () => {
  it('keeps the followed runners in standings order', () => {
    expect(
      listFollowedRunners([LEADER, OUT_FOLLOWED, RUNNING_FOLLOWED], new Set(['running', 'out'])),
    ).toEqual([OUT_FOLLOWED, RUNNING_FOLLOWED]);
  });
});

function focusInputs(overrides: Partial<RunnerFocusInputs> = {}): RunnerFocusInputs {
  return {
    edition: {
      startsAt: STARTS_AT,
      intervalMinutes: 60,
      gpx: {
        distanceMeters: 6_700,
        elevationGainMeters: 0,
        trackJson: { points: [] },
        startLatLng: { lat: 0, lng: 0 },
      },
    },
    entry: entry('running', { kind: 'in-race', lastLoop: 2 }, 50 * 60_000),
    stations: [{ id: 'bridge', name: 'Le Pont', distanceMeters: 2_000 }],
    passages: [
      {
        editionSlug: 'lepin-2027',
        runnerSlug: 'running',
        loopIndex: 3,
        stationId: 'bridge',
        passedAt: '2027-05-01T10:15:00.000Z',
        source: 'admin',
      },
    ],
    loopFinishes: [],
    nowMs: STARTS_AT_MS + 2 * HOUR_MS + 20 * 60_000,
    ...overrides,
  };
}

describe('buildRunnerFocus', () => {
  it('follows the running loop and projects the arrival', () => {
    const focus = buildRunnerFocus(
      focusInputs({
        loopFinishes: [
          { runnerSlug: 'running', loopIndex: 2, finishedAt: '2027-05-01T09:50:00.000Z' },
        ],
      }),
    );
    expect(focus.loopIndex).toBe(3);
    expect(focus.nodes.map((node) => node.state)).toEqual(['passed', 'passed', 'next']);
    expect(focus.arrival).toEqual({
      arrivalMs: STARTS_AT_MS + 2 * HOUR_MS + 50 * 60_000,
      marginMs: 10 * 60_000,
    });
  });

  it('projects no arrival for an out runner', () => {
    const focus = buildRunnerFocus(
      focusInputs({
        entry: entry('running', { kind: 'dnf', outAtLoop: 0, reason: 'did-not-start' }, 0),
      }),
    );
    expect(focus.arrival).toBeNull();
  });

  it('closes the loop with the recorded finish', () => {
    const focus = buildRunnerFocus(
      focusInputs({
        loopFinishes: [
          { runnerSlug: 'other', loopIndex: 3, finishedAt: '2027-05-01T10:40:00.000Z' },
          { runnerSlug: 'running', loopIndex: 3, finishedAt: '2027-05-01T10:45:00.000Z' },
        ],
        entry: entry('running', { kind: 'in-race', lastLoop: 3 }),
      }),
    );
    expect(focus.loopIndex).toBe(3);
    expect(focus.nodes.at(-1)?.passedAt).toBe('2027-05-01T10:45:00.000Z');
    expect(focus.arrival).toBeNull();
  });
});

describe('selectFocusRankLabel', () => {
  it.each([
    { language: 'fr', first: '1er', ranked: '3e', tied: 'ex æquo' },
    { language: 'en', first: '1st overall', ranked: 'Rank 3', tied: 'tied' },
  ])(
    'reads a tied runner as tied, the leader as first and a ranked runner by rank, in $language',
    ({ language, first, ranked, tied }) => {
      const translate = i18next.getFixedT(language);
      const tiedLabel = selectFocusRankLabel('ex-aequo');
      const firstLabel = selectFocusRankLabel(1);
      const rankedLabel = selectFocusRankLabel(3);

      expect(translate(tiedLabel.key, tiedLabel)).toBe(tied);
      expect(translate(firstLabel.key, firstLabel)).toBe(first);
      expect(translate(rankedLabel.key, rankedLabel)).toBe(ranked);
    },
  );
});

describe('selectFocusWhereLabel', () => {
  const LOOP_METRES = 6_700;
  const OUT_AFTER_TWO_LOOPS = { kind: 'dnf', outAtLoop: 2, reason: 'manual' } as const;
  const ABSENT = { kind: 'dnf', outAtLoop: 0, reason: 'did-not-start' } as const;
  const RUNNING_LOOP_THREE = { kind: 'in-race', lastLoop: 2 } as const;

  function readWhere(
    language: string,
    status: RunnerStatusDto,
    loopFraction: number | null,
    isRaceOver = false,
  ) {
    const label = selectFocusWhereLabel({
      status,
      isRaceOver,
      loopDistanceMetres: LOOP_METRES,
      loopFraction,
      language,
    });
    return i18next.getFixedT(language)(label.key, label);
  }

  it('shows the distance covered on the loop while the runner is located', () => {
    expect(readWhere('fr', RUNNING_LOOP_THREE, 0.5)).toBe('3,4 KM');
    expect(readWhere('en', OUT_AFTER_TWO_LOOPS, 0.5)).toBe('3.4 KM');
  });

  it.each([
    { language: 'fr', out: 'DNF · B3', absent: 'DNS', running: 'B3', over: 'B2' },
    { language: 'en', out: 'DNF · L3', absent: 'DNS', running: 'L3', over: 'L2' },
  ])(
    'falls back to the standing of a runner the map does not locate, in $language',
    ({ language, out, absent, running, over }) => {
      expect(readWhere(language, OUT_AFTER_TWO_LOOPS, null)).toBe(out);
      expect(readWhere(language, ABSENT, null)).toBe(absent);
      expect(readWhere(language, RUNNING_LOOP_THREE, null)).toBe(running);
      expect(readWhere(language, RUNNING_LOOP_THREE, null, true)).toBe(over);
    },
  );
});
