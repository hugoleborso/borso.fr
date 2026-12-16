import { describe, expect, it } from 'vitest';
import type {
  LiveEventsDto,
  RaceEditionDto,
  RankedRelayTeamDto,
  RankedRunnerDto,
  RunnerDto,
  StationPassageDto,
} from '../lib/race.types';
import {
  composeArchivedRacePath,
  describeReplayInstant,
  projectReplayMarks,
  type ReplayInput,
  selectEventsUpTo,
  selectPassagesUpTo,
  selectReplayBounds,
  selectStandingsAt,
} from './archived-race.core';

const HOUR_MS = 60 * 60 * 1000;
const START = '2026-09-19T06:00:00.000Z';
const START_MS = new Date(START).getTime();

const EDITION: RaceEditionDto = {
  slug: 'lepin-2026',
  displayName: 'Last Loop Lépin 2026',
  startsAt: START,
  endsAt: '2026-09-19T22:00:00.000Z',
  sunriseAt: '2026-09-19T05:15:00.000Z',
  sunsetAt: '2026-09-19T17:45:00.000Z',
  intervalMinutes: 60,
  status: 'finished',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [{ lat: 45.55, lng: 5.78 }] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};

function runner(slug: string, displayName: string): RunnerDto {
  return { editionSlug: 'lepin-2026', slug, displayName, photoKey: null, bib: null };
}

const ALICE = runner('alice', 'Alice');
const BOB = runner('bob', 'Bob');
const CARLA = runner('carla', 'Carla');
const DAN = runner('dan', 'Dan');

function finishAt(loopIndex: number, minutes: number): string {
  return new Date(START_MS + (loopIndex - 1) * HOUR_MS + minutes * 60_000).toISOString();
}

function finishesOf(slug: string, loops: number, minutes: number) {
  return Array.from({ length: loops }, (_, offset) => ({
    runnerSlug: slug,
    loopIndex: offset + 1,
    finishedAt: finishAt(offset + 1, minutes),
  }));
}

const EVENTS: LiveEventsDto = {
  loopFinishes: [
    ...finishesOf('alice', 5, 45),
    ...finishesOf('bob', 4, 50),
    ...finishesOf('carla', 2, 55),
  ],
  runnersOut: [
    {
      runnerSlug: 'dan',
      outAtLoop: 0,
      reason: 'manual',
      decidedAt: new Date(START_MS + 20 * 60_000).toISOString(),
    },
  ],
};

const FINAL_RANKED: readonly RankedRunnerDto[] = [
  {
    runner: ALICE,
    rank: 1,
    status: { kind: 'finisher', lastLoop: 5 },
    lastLoopDurationMs: 45 * 60_000,
    lastFinishedAt: finishAt(5, 45),
  },
  {
    runner: BOB,
    rank: 2,
    status: { kind: 'dnf', outAtLoop: 4, reason: 'late' },
    lastLoopDurationMs: 50 * 60_000,
    lastFinishedAt: finishAt(4, 50),
  },
  {
    runner: CARLA,
    rank: 3,
    status: { kind: 'dnf', outAtLoop: 2, reason: 'late' },
    lastLoopDurationMs: 55 * 60_000,
    lastFinishedAt: finishAt(2, 55),
  },
  {
    runner: DAN,
    rank: 4,
    status: { kind: 'dnf', outAtLoop: 0, reason: 'manual' },
    lastLoopDurationMs: null,
    lastFinishedAt: null,
  },
];

const INPUT: ReplayInput = {
  edition: EDITION,
  finalStandings: {
    ranked: FINAL_RANKED,
    relayRanked: [],
    fastestLap: [{ runnerSlug: 'alice', durationMs: 45 * 60_000 }],
  },
  events: EVENTS,
};

function passage(passedAt: string): StationPassageDto {
  return {
    editionSlug: 'lepin-2026',
    runnerSlug: 'alice',
    loopIndex: 1,
    stationId: 'lake',
    passedAt,
    source: 'volunteer',
  };
}

const BOUNDS = selectReplayBounds(INPUT);
const MARKS = projectReplayMarks(INPUT, BOUNDS);

function statusOf(ranked: readonly RankedRunnerDto[], slug: string) {
  return ranked.find((entry) => entry.runner.slug === slug)?.status;
}

// @FollowsBlueprint test-pure-unit
describe('composeArchivedRacePath', () => {
  it('builds the address of an edition replay', () => {
    expect(composeArchivedRacePath('lepin-2026')).toBe('/archives/lepin-2026');
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectReplayBounds', () => {
  it('runs from the start to the instant the live screen freezes the finished race on', () => {
    expect(BOUNDS).toEqual({ startMs: START_MS, endMs: START_MS + 5 * HOUR_MS - 1 });
  });

  it('lasts at least the first loop when nobody ran', () => {
    const nobody = {
      ...INPUT,
      finalStandings: { ranked: [], relayRanked: [], fastestLap: [] },
    };
    expect(selectReplayBounds(nobody)).toEqual({
      startMs: START_MS,
      endMs: START_MS + HOUR_MS - 1,
    });
  });
});

// @FollowsBlueprint test-pure-unit
describe('projectReplayMarks', () => {
  it('puts one tick at the start of each loop', () => {
    expect(MARKS.loopStarts.map((mark) => mark.loopIndex)).toEqual([1, 2, 3, 4, 5]);
    expect(MARKS.loopStarts[0]?.fraction).toBe(0);
    expect(MARKS.loopStarts[1]?.fraction).toBeCloseTo(HOUR_MS / (5 * HOUR_MS - 1));
  });

  it('puts each elimination at its decision, or at the top that closed the missed loop', () => {
    expect(
      MARKS.eliminations.map((mark) => [mark.runnerName, mark.atMs - START_MS, mark.outAtLoop]),
    ).toEqual([
      ['Dan', 20 * 60_000, 0],
      ['Carla', 3 * HOUR_MS, 2],
      ['Bob', 5 * HOUR_MS - 1, 4],
    ]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectStandingsAt', () => {
  it('shows the server final standings at the end', () => {
    expect(selectStandingsAt(INPUT, BOUNDS, BOUNDS.endMs)).toBe(INPUT.finalStandings);
  });

  it('keeps a runner out at loop 2 in the race during loop 2', () => {
    const standings = selectStandingsAt(INPUT, BOUNDS, START_MS + HOUR_MS + 30 * 60_000);
    expect(statusOf(standings.ranked, 'carla')).toEqual({ kind: 'in-race', lastLoop: 1 });
    expect(statusOf(standings.ranked, 'dan')).toEqual({
      kind: 'dnf',
      outAtLoop: 0,
      reason: 'manual',
    });
  });

  it('marks a runner out once the top closing their missed loop has passed', () => {
    const standings = selectStandingsAt(INPUT, BOUNDS, START_MS + 3 * HOUR_MS + 1);
    expect(statusOf(standings.ranked, 'carla')).toEqual({
      kind: 'dnf',
      outAtLoop: 2,
      reason: 'late',
    });
    expect(standings.ranked[0]?.lastFinishedAt).toBe(finishAt(3, 45));
  });

  it('ignores the withdrawal decided after the cursor', () => {
    const standings = selectStandingsAt(INPUT, BOUNDS, START_MS + 10 * 60_000);
    expect(statusOf(standings.ranked, 'dan')).toEqual({ kind: 'in-race', lastLoop: 0 });
    expect(standings.fastestLap).toEqual([]);
  });

  it('keeps relay teams apart, with the name of their final runner', () => {
    const team: RankedRelayTeamDto = {
      runner: runner('lacustres', 'Les Lacustres'),
      rank: 1,
      status: { kind: 'in-race', lastLoop: 1 },
      lastLoopDurationMs: null,
      lastFinishedAt: null,
      currentRunnerName: 'Nina',
    };
    const withRelay: ReplayInput = {
      ...INPUT,
      finalStandings: { ...INPUT.finalStandings, relayRanked: [team] },
    };
    const standings = selectStandingsAt(withRelay, BOUNDS, START_MS + 30 * 60_000);
    expect(standings.relayRanked.map((entry) => entry.currentRunnerName)).toEqual(['Nina']);
    expect(standings.ranked.map((entry) => entry.runner.slug)).not.toContain('lacustres');
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectEventsUpTo', () => {
  it('keeps only the loop finishes and withdrawals at or before the instant', () => {
    const events = selectEventsUpTo(EVENTS, START_MS + 45 * 60_000);
    expect(events.loopFinishes.map((finish) => finish.runnerSlug)).toEqual(['alice']);
    expect(events.runnersOut.map((runnerOut) => runnerOut.runnerSlug)).toEqual(['dan']);
    expect(selectEventsUpTo(EVENTS, START_MS).runnersOut).toEqual([]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectPassagesUpTo', () => {
  it('keeps only the station passages at or before the instant', () => {
    const passages = [passage(finishAt(1, 10)), passage(finishAt(1, 30))];
    expect(selectPassagesUpTo(passages, START_MS + 10 * 60_000)).toEqual([passages[0]]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('describeReplayInstant', () => {
  it('names the race start before anything happened', () => {
    expect(describeReplayInstant(INPUT, BOUNDS, MARKS, START_MS + 60_000)).toEqual({
      key: 'archived-race.loop-at',
      loop: 1,
      clockMs: START_MS + 60_000,
      caption: { key: 'archived-race.caption.start' },
    });
  });

  it('names a runner who did not start', () => {
    expect(describeReplayInstant(INPUT, BOUNDS, MARKS, START_MS + 30 * 60_000).caption).toEqual({
      key: 'archived-race.caption.did-not-start',
      name: 'Dan',
    });
  });

  it('names the latest runner out and the loop under way', () => {
    const label = describeReplayInstant(INPUT, BOUNDS, MARKS, START_MS + 3 * HOUR_MS + 1);
    expect(label.loop).toBe(4);
    expect(label.caption).toEqual({ key: 'archived-race.caption.out', name: 'Carla', loop: 2 });
  });

  it('names the finishers at the end', () => {
    expect(describeReplayInstant(INPUT, BOUNDS, MARKS, BOUNDS.endMs)).toEqual({
      key: 'archived-race.end-at',
      loop: 5,
      clockMs: BOUNDS.endMs,
      caption: { key: 'archived-race.caption.finish', names: 'Alice', count: 1, loop: 5 },
    });
  });

  it('falls back to the latest elimination at the end when nobody finished', () => {
    const noFinisher: ReplayInput = {
      ...INPUT,
      finalStandings: { ...INPUT.finalStandings, ranked: FINAL_RANKED.slice(1) },
    };
    const bounds = selectReplayBounds(noFinisher);
    const marks = projectReplayMarks(noFinisher, bounds);
    expect(describeReplayInstant(noFinisher, bounds, marks, bounds.endMs).caption).toEqual({
      key: 'archived-race.caption.out',
      name: 'Bob',
      loop: 4,
    });
  });
});
