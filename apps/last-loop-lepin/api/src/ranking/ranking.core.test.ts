import { describe, expect, it } from 'vitest';
import type { RaceEdition } from '../edition/edition.types';
import type { LoopPunch, ManualDidNotFinish } from '../punch/punch.types';
import type { Runner } from '../runner/runner.types';
import { computeStandings, formatStandingsAsCsv, mostRecentCorrectionAt } from './ranking.core';
import type { Standings } from './ranking.types';

const EDITION: RaceEdition = {
  slug: 'lepin-2026',
  displayName: '2026',
  startsAt: new Date('2026-09-19T06:00:00+02:00'),
  endsAt: new Date('2026-09-19T22:00:00+02:00'),
  sunriseAt: new Date('2026-09-19T07:15:00+02:00'),
  sunsetAt: new Date('2026-09-19T19:45:00+02:00'),
  intervalMinutes: 60,
  gpx: {
    distanceMeters: 5800,
    elevationGainMeters: 250,
    trackJson: { points: [{ lat: 45.55, lng: 5.78 }] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
  status: 'live',
};

const RUNNERS: readonly Runner[] = [
  { editionSlug: 'lepin-2026', slug: 'alice', displayName: 'Alice', photoKey: null, bib: 1 },
  { editionSlug: 'lepin-2026', slug: 'bob', displayName: 'Bob', photoKey: null, bib: 2 },
  { editionSlug: 'lepin-2026', slug: 'carla', displayName: 'Carla', photoKey: null, bib: 3 },
];

function punch(
  runnerSlug: string,
  loopIndex: number,
  finishedAtIso: string,
  voidedAtIso: string | null = null,
  ranByAccountId: string | null = null,
): LoopPunch {
  return {
    id: `${runnerSlug}-${loopIndex}`,
    editionSlug: 'lepin-2026',
    runnerSlug,
    loopIndex,
    finishedAt: new Date(finishedAtIso),
    correctedAt: null,
    voidedAt: voidedAtIso === null ? null : new Date(voidedAtIso),
    source: 'admin',
    clientLat: null,
    clientLng: null,
    clientAccuracyM: null,
    distanceFromCenterM: null,
    userAgent: null,
    ranByAccountId,
  };
}

// @FollowsBlueprint test-pure-unit
function fullDistancePunches(slug: string): LoopPunch[] {
  return Array.from({ length: 16 }, (_, index) =>
    punch(slug, index + 1, `2026-09-19T${String(6 + index).padStart(2, '0')}:50:00+02:00`),
  );
}

describe('computeStandings', () => {
  it('returns every runner in race before any punches', () => {
    const now = new Date('2026-09-19T06:30:00+02:00');
    const standings = computeStandings(EDITION, RUNNERS, [], [], now);
    expect(standings.ranked).toHaveLength(3);
    expect(standings.ranked.every((entry) => entry.status.kind === 'in-race')).toBe(true);
    expect(standings.raceEnded).toBe(false);
  });

  it('ranks deeper-loop runners higher mid-race', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('alice', 2, '2026-09-19T07:55:00+02:00'),
      punch('bob', 1, '2026-09-19T06:58:00+02:00'),
      punch('carla', 1, '2026-09-19T06:59:00+02:00'),
      punch('carla', 2, '2026-09-19T07:58:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    expect(standings.ranked[0]?.runner.slug).toBe('alice');
    expect(standings.ranked[1]?.runner.slug).toBe('carla');
    expect(standings.ranked[2]?.runner.slug).toBe('bob');
  });

  it('tie-breaks identical loops by earliest finishing time', () => {
    const now = new Date('2026-09-19T07:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:30+02:00'),
      punch('bob', 1, '2026-09-19T06:55:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    expect(standings.ranked[0]?.runner.slug).toBe('bob');
    expect(standings.ranked[1]?.runner.slug).toBe('alice');
  });

  it('ranks a runner with no punch after a runner of the same depth who has one', () => {
    const now = new Date('2026-09-19T09:30:00+02:00');
    const punches = [punch('bob', 2, '2026-09-19T07:55:00+02:00')];
    const standings = computeStandings(EDITION, RUNNERS.slice(0, 2), punches, [], now);
    expect(standings.ranked.map((entry) => entry.runner.slug)).toEqual(['bob', 'alice']);
    expect(standings.ranked.map((entry) => entry.status)).toEqual([
      { kind: 'dnf', outAtLoop: 0, reason: 'late' },
      { kind: 'dnf', outAtLoop: 0, reason: 'did-not-start' },
    ]);
  });

  it('reads punches supplied out of loop order', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = [
      punch('alice', 2, '2026-09-19T07:55:00+02:00'),
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    const alice = standings.ranked.find((entry) => entry.runner.slug === 'alice');
    expect(alice?.status).toEqual({ kind: 'finisher', lastLoop: 2 });
    expect(alice?.lastFinishedAt).toEqual(new Date('2026-09-19T07:55:00+02:00'));
  });

  it('keeps an in-race runner ahead of a deeper-running manual DNF', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:40:00+02:00'),
      punch('alice', 2, '2026-09-19T07:40:00+02:00'),
      punch('bob', 1, '2026-09-19T06:55:00+02:00'),
      punch('bob', 2, '2026-09-19T07:55:00+02:00'),
    ];
    const manualDidNotFinishes: readonly ManualDidNotFinish[] = [
      {
        editionSlug: 'lepin-2026',
        runnerSlug: 'alice',
        outAtLoop: 2,
        reason: 'manual',
        decidedAt: new Date('2026-09-19T08:01:00+02:00'),
      },
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, manualDidNotFinishes, now);
    expect(standings.ranked[0]?.runner.slug).toBe('bob');
    expect(standings.ranked[0]?.status.kind).toBe('in-race');
    expect(standings.ranked.findIndex((entry) => entry.runner.slug === 'alice')).toBeGreaterThan(0);
  });

  it('ranks the deeper loop first even when it was finished later', () => {
    const now = new Date('2026-09-19T07:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('alice', 2, '2026-09-19T07:25:00+02:00'),
      punch('bob', 1, '2026-09-19T06:50:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    expect(standings.ranked[0]?.runner.slug).toBe('alice');
    expect(standings.ranked[1]?.runner.slug).toBe('bob');
    expect(standings.ranked.slice(0, 2).map((entry) => entry.rank)).toEqual([1, 2]);
  });

  it('does not tie an in-race runner with a DNF who matched them exactly', () => {
    const now = new Date('2026-09-19T07:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00.000+02:00'),
      punch('bob', 1, '2026-09-19T06:55:00.000+02:00'),
    ];
    const manualDidNotFinishes: readonly ManualDidNotFinish[] = [
      {
        editionSlug: 'lepin-2026',
        runnerSlug: 'bob',
        outAtLoop: 1,
        reason: 'manual',
        decidedAt: new Date('2026-09-19T07:01:00+02:00'),
      },
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, manualDidNotFinishes, now);
    expect(standings.ranked[0]?.runner.slug).toBe('alice');
    expect(standings.ranked[0]?.rank).toBe(1);
    expect(standings.ranked[1]?.runner.slug).toBe('bob');
    expect(standings.ranked[1]?.rank).toBe(2);
  });

  it('does not tie two in-race runners whose loop counts differ but whose last punch lands on the same instant', () => {
    const now = new Date('2026-09-19T07:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00.000+02:00'),
      punch('alice', 2, '2026-09-19T07:20:00.000+02:00'),
      punch('bob', 1, '2026-09-19T07:20:00.000+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    expect(standings.ranked[0]?.runner.slug).toBe('alice');
    expect(standings.ranked[0]?.rank).toBe(1);
    expect(standings.ranked[1]?.runner.slug).toBe('bob');
    expect(standings.ranked[1]?.rank).toBe(2);
  });

  it('marks only the tied pair ex-aequo, leaving the runner ahead of them ranked first', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:40:00+02:00'),
      punch('alice', 2, '2026-09-19T07:40:00+02:00'),
      punch('bob', 1, '2026-09-19T06:55:00+02:00'),
      punch('bob', 2, '2026-09-19T07:55:00.000+02:00'),
      punch('carla', 1, '2026-09-19T06:58:00+02:00'),
      punch('carla', 2, '2026-09-19T07:55:00.000+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    expect(standings.ranked.map((entry) => entry.rank)).toEqual([1, 'ex-aequo', 'ex-aequo']);
    expect(standings.ranked[0]?.runner.slug).toBe('alice');
  });

  it('marks two runners ex-aequo on identical millisecond timestamps', () => {
    const now = new Date('2026-09-19T07:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00.000+02:00'),
      punch('bob', 1, '2026-09-19T06:55:00.000+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    expect(standings.ranked[0]?.rank).toBe('ex-aequo');
    expect(standings.ranked[1]?.rank).toBe('ex-aequo');
  });

  it('puts late runners (DNF=late) after in-race ones, ranked by depth reached', () => {
    const now = new Date('2026-09-19T08:00:30+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('alice', 2, '2026-09-19T07:55:00+02:00'),
      punch('carla', 1, '2026-09-19T06:59:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    const lastIndex = standings.ranked.length - 1;
    expect(standings.ranked[0]?.runner.slug).toBe('alice');
    expect(standings.ranked[1]?.runner.slug).toBe('carla');
    expect(standings.ranked[2]?.runner.slug).toBe('bob');
    expect(standings.ranked[lastIndex]?.status.kind).toBe('dnf');
  });

  it('treats manual DNFs as DNF regardless of punch count', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('alice', 2, '2026-09-19T07:55:00+02:00'),
    ];
    const manualDidNotFinishes: readonly ManualDidNotFinish[] = [
      {
        editionSlug: 'lepin-2026',
        runnerSlug: 'alice',
        outAtLoop: 2,
        reason: 'manual',
        decidedAt: new Date('2026-09-19T08:01:00+02:00'),
      },
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, manualDidNotFinishes, now);
    expect(standings.ranked.find((entry) => entry.runner.slug === 'alice')?.status.kind).toBe(
      'dnf',
    );
  });

  it('ignores voided punches', () => {
    const now = new Date('2026-09-19T07:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('bob', 1, '2026-09-19T06:55:00+02:00', '2026-09-19T07:00:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    expect(standings.ranked.find((entry) => entry.runner.slug === 'bob')?.status.kind).toBe('dnf');
    expect(standings.ranked[0]?.runner.slug).toBe('alice');
  });

  it('marks raceEnded true once now passes endsAt', () => {
    const now = new Date('2026-09-19T22:30:00+02:00');
    const standings = computeStandings(EDITION, RUNNERS, [], [], now);
    expect(standings.raceEnded).toBe(true);
  });

  it('keeps the race going ten minutes in, with one solo runner and one relay team racing', () => {
    const now = new Date('2026-09-19T06:10:00+02:00');
    const standings = computeStandings(
      EDITION,
      [...RUNNERS.slice(0, 1), ...RELAY_TEAMS.slice(0, 1)],
      [],
      [],
      now,
      RELAYS,
    );
    expect(standings.raceEnded).toBe(false);
  });

  it('keeps the race going while the last runner in race runs the loop the others missed', () => {
    const now = new Date('2026-09-19T07:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('bob', 1, '2026-09-19T06:56:00+02:00'),
    ];
    const withdrawn: ManualDidNotFinish = {
      editionSlug: 'lepin-2026',
      runnerSlug: 'bob',
      outAtLoop: 1,
      reason: 'manual',
      decidedAt: now,
    };
    const standings = computeStandings(EDITION, RUNNERS.slice(0, 2), punches, [withdrawn], now);
    expect(standings.raceEnded).toBe(false);
  });

  it('keeps the race going while two runners are still in race, even a loop apart', () => {
    const now = new Date('2026-09-19T07:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('alice', 2, '2026-09-19T07:25:00+02:00'),
      punch('bob', 1, '2026-09-19T06:56:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS.slice(0, 2), punches, [], now);
    expect(standings.raceEnded).toBe(false);
  });

  it('keeps the race going while one runner out has run as many loops as the last one in race', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('alice', 2, '2026-09-19T07:55:00+02:00'),
      punch('bob', 1, '2026-09-19T06:56:00+02:00'),
      punch('bob', 2, '2026-09-19T07:56:00+02:00'),
      punch('carla', 1, '2026-09-19T06:57:00+02:00'),
    ];
    const withdrawn: ManualDidNotFinish = {
      editionSlug: 'lepin-2026',
      runnerSlug: 'bob',
      outAtLoop: 2,
      reason: 'manual',
      decidedAt: now,
    };
    const standings = computeStandings(EDITION, RUNNERS.slice(0, 3), punches, [withdrawn], now);
    expect(standings.raceEnded).toBe(false);
  });

  it('ends the race once nobody is left in race', () => {
    const now = new Date('2026-09-19T07:30:00+02:00');
    const standings = computeStandings(EDITION, RUNNERS.slice(0, 1), [], [], now);
    expect(standings.raceEnded).toBe(true);
  });

  it('marks raceEnded true when the last runner in race has run a loop the others did not', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('alice', 2, '2026-09-19T07:55:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    expect(standings.raceEnded).toBe(true);
    expect(standings.ranked[0]?.runner.slug).toBe('alice');
    expect(standings.ranked[0]?.status.kind).toBe('finisher');
  });

  it('treats a punch with a missing intermediate loop as still in-race up to the gap', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('alice', 3, '2026-09-19T08:55:00+02:00'),
      punch('bob', 1, '2026-09-19T06:56:00+02:00'),
      punch('bob', 2, '2026-09-19T07:56:00+02:00'),
      punch('carla', 1, '2026-09-19T06:57:00+02:00'),
      punch('carla', 2, '2026-09-19T07:57:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    const alice = standings.ranked.find((entry) => entry.runner.slug === 'alice');
    expect(alice?.status).toEqual({ kind: 'dnf', outAtLoop: 1, reason: 'late' });
  });

  it('makes the winner a finisher once the field is decided, however many tops pass after', () => {
    const tops = ['10:30', '11:30', '21:59', '23:30'];
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('alice', 2, '2026-09-19T07:55:00+02:00'),
      punch('alice', 3, '2026-09-19T08:57:00+02:00'),
      punch('bob', 1, '2026-09-19T06:57:00+02:00'),
      punch('bob', 2, '2026-09-19T07:58:00+02:00'),
      punch('carla', 1, '2026-09-19T06:58:00+02:00'),
    ];
    for (const top of tops) {
      const now = new Date(`2026-09-19T${top}:00+02:00`);
      const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
      expect(standings.raceEnded).toBe(true);
      expect(
        standings.ranked.map((entry) => [entry.runner.slug, entry.rank, entry.status]),
      ).toEqual([
        ['alice', 1, { kind: 'finisher', lastLoop: 3 }],
        ['bob', 2, { kind: 'dnf', outAtLoop: 2, reason: 'late' }],
        ['carla', 3, { kind: 'dnf', outAtLoop: 1, reason: 'late' }],
      ]);
    }
  });

  it('still marks the last runner out when every rival is out and the runner never ran a loop alone', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('bob', 1, '2026-09-19T06:57:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS.slice(0, 2), punches, [], now);
    expect(standings.raceEnded).toBe(true);
    expect(standings.ranked.map((entry) => entry.status)).toEqual([
      { kind: 'dnf', outAtLoop: 1, reason: 'late' },
      { kind: 'dnf', outAtLoop: 1, reason: 'late' },
    ]);
  });

  it('reports a final ranking after endsAt — runners are ranked by depth and ex-aequo applied on equal last-loop time', () => {
    const now = new Date('2026-09-19T22:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('alice', 2, '2026-09-19T07:55:00+02:00'),
      punch('bob', 1, '2026-09-19T06:58:00+02:00'),
      punch('bob', 2, '2026-09-19T07:55:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    expect(standings.raceEnded).toBe(true);
    expect(standings.ranked[0]?.rank).toBe('ex-aequo');
  });

  it('attaches lastLoopDurationMs and lastFinishedAt for in-race runners', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('alice', 2, '2026-09-19T07:55:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    const alice = standings.ranked.find((entry) => entry.runner.slug === 'alice');
    expect(alice?.lastLoopDurationMs).toBe(55 * 60_000);
    expect(alice?.lastFinishedAt).toEqual(new Date('2026-09-19T07:55:00+02:00'));
  });

  it('computedAt mirrors the now argument', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const standings = computeStandings(EDITION, RUNNERS, [], [], now);
    expect(standings.computedAt).toEqual(now);
  });

  it('returns an empty fastestLap before any punch is recorded', () => {
    const now = new Date('2026-09-19T06:30:00+02:00');
    const standings = computeStandings(EDITION, RUNNERS, [], [], now);
    expect(standings.fastestLap).toEqual([]);
  });

  it('makes full-distance runners finishers when standings are recomputed long after endsAt', () => {
    const now = new Date('2026-09-21T22:30:00+02:00');
    const punches = Array.from({ length: 16 }, (_, index) =>
      punch('alice', index + 1, `2026-09-19T${String(6 + index).padStart(2, '0')}:55:00+02:00`),
    );
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    const alice = standings.ranked.find((entry) => entry.runner.slug === 'alice');
    expect(alice?.status).toEqual({ kind: 'finisher', lastLoop: 16 });
    expect(standings.raceEnded).toBe(true);
  });

  it('keeps the DNF reason and outAtLoop honest for runners who stopped before the end, regardless of how long ago endsAt was', () => {
    const now = new Date('2026-09-21T22:30:00+02:00');
    const punches = ['alice', 'bob'].flatMap((slug) =>
      Array.from({ length: slug === 'bob' ? 10 : 16 }, (_, index) =>
        punch(slug, index + 1, `2026-09-19T${String(6 + index).padStart(2, '0')}:55:00+02:00`),
      ),
    );
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    const bob = standings.ranked.find((entry) => entry.runner.slug === 'bob');
    expect(bob?.status).toEqual({ kind: 'dnf', outAtLoop: 10, reason: 'late' });
  });

  it('ranks four 16-loop finishers in finish-time order when viewed days after endsAt', () => {
    const now = new Date('2026-09-21T22:30:00+02:00');
    const finisherSlugs = ['alice', 'bob', 'carla'] as const;
    const finishMinutesByLoop16: Record<(typeof finisherSlugs)[number], number> = {
      alice: 50,
      bob: 53,
      carla: 56,
    };
    const punches = finisherSlugs.flatMap((slug) =>
      Array.from({ length: 16 }, (_, index) =>
        punch(
          slug,
          index + 1,
          index === 15
            ? `2026-09-19T21:${String(finishMinutesByLoop16[slug]).padStart(2, '0')}:00+02:00`
            : `2026-09-19T${String(6 + index).padStart(2, '0')}:55:00+02:00`,
        ),
      ),
    );
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    expect(standings.ranked.slice(0, 3).map((entry) => entry.runner.slug)).toEqual([
      'alice',
      'bob',
      'carla',
    ]);
    expect(standings.ranked.slice(0, 3).every((entry) => entry.status.kind === 'finisher')).toBe(
      true,
    );
    expect(standings.ranked.slice(0, 3).map((entry) => entry.rank)).toEqual([1, 2, 3]);
  });

  it('surfaces the fastest runner in fastestLap after a few loops, with the expected durationMs', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:45:00+02:00'),
      punch('alice', 2, '2026-09-19T07:50:00+02:00'),
      punch('bob', 1, '2026-09-19T06:47:00+02:00'),
      punch('bob', 2, '2026-09-19T07:42:00+02:00'),
      punch('carla', 1, '2026-09-19T06:51:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RUNNERS, punches, [], now);
    expect(standings.fastestLap).toEqual([{ runnerSlug: 'bob', durationMs: 42 * 60_000 }]);
  });
});

function amendedPunch(
  runnerSlug: string,
  loopIndex: number,
  amendments: { correctedAtIso?: string; voidedAtIso?: string },
): LoopPunch {
  return {
    ...punch(runnerSlug, loopIndex, '2026-09-19T06:55:00+02:00'),
    correctedAt:
      amendments.correctedAtIso === undefined ? null : new Date(amendments.correctedAtIso),
    voidedAt: amendments.voidedAtIso === undefined ? null : new Date(amendments.voidedAtIso),
  };
}

// @FollowsBlueprint test-pure-unit
describe('mostRecentCorrectionAt', () => {
  it('returns null when no punch has been corrected or voided', () => {
    const untouched = [
      punch('alice', 1, '2026-09-19T06:55:00+02:00'),
      punch('bob', 1, '2026-09-19T06:58:00+02:00'),
    ];
    expect(mostRecentCorrectionAt(untouched)).toBeNull();
  });

  it('returns null for an empty punch list', () => {
    expect(mostRecentCorrectionAt([])).toBeNull();
  });

  it('returns the latest instant across corrections and voids, whatever the punch order', () => {
    const punches = [
      amendedPunch('alice', 1, { correctedAtIso: '2026-09-19T07:00:00+02:00' }),
      amendedPunch('bob', 1, { voidedAtIso: '2026-09-19T09:00:00+02:00' }),
      amendedPunch('carla', 1, { correctedAtIso: '2026-09-19T08:00:00+02:00' }),
      punch('alice', 2, '2026-09-19T07:55:00+02:00'),
    ];
    expect(mostRecentCorrectionAt(punches)).toEqual(new Date('2026-09-19T09:00:00+02:00'));
  });

  it('returns a correction when it is the latest amendment of all', () => {
    const punches = [
      amendedPunch('alice', 1, { voidedAtIso: '2026-09-19T07:00:00+02:00' }),
      amendedPunch('bob', 1, { correctedAtIso: '2026-09-19T10:00:00+02:00' }),
    ];
    expect(mostRecentCorrectionAt(punches)).toEqual(new Date('2026-09-19T10:00:00+02:00'));
  });

  it('takes the later of the two instants when one punch was both corrected and voided', () => {
    const punches = [
      amendedPunch('alice', 1, {
        correctedAtIso: '2026-09-19T07:00:00+02:00',
        voidedAtIso: '2026-09-19T07:30:00+02:00',
      }),
    ];
    expect(mostRecentCorrectionAt(punches)).toEqual(new Date('2026-09-19T07:30:00+02:00'));
  });
});

const CSV_HEADER =
  'rank,bib,runner_slug,display_name,status,out_at_loop,last_loop,last_finished_at';

function standingsOf(ranked: Standings['ranked']): Standings {
  return {
    editionSlug: 'lepin-2026',
    computedAt: new Date('2026-09-19T22:30:00+02:00'),
    raceEnded: true,
    ranked,
    relayRanked: [],
    fastestLap: [],
  };
}

// @FollowsBlueprint test-pure-unit
describe('formatStandingsAsCsv', () => {
  it('writes the header even when nobody is ranked', () => {
    expect(formatStandingsAsCsv(standingsOf([]))).toBe(`${CSV_HEADER}\n\n`);
  });

  it('fills last_loop for an in-race runner and out_at_loop for a DNF, never both', () => {
    const csv = formatStandingsAsCsv(
      standingsOf([
        {
          runner: {
            editionSlug: 'lepin-2026',
            slug: 'alice',
            displayName: 'Alice',
            photoKey: null,
            bib: 1,
          },
          rank: 1,
          status: { kind: 'in-race', lastLoop: 16 },
          lastLoopDurationMs: 55 * 60_000,
          lastFinishedAt: new Date('2026-09-19T21:50:00Z'),
        },
        {
          runner: {
            editionSlug: 'lepin-2026',
            slug: 'bob',
            displayName: 'Bob',
            photoKey: null,
            bib: 2,
          },
          rank: 2,
          status: { kind: 'dnf', outAtLoop: 9, reason: 'late' },
          lastLoopDurationMs: null,
          lastFinishedAt: new Date('2026-09-19T14:52:00Z'),
        },
      ]),
    );
    expect(csv.split('\n')).toEqual([
      CSV_HEADER,
      '1,1,alice,"Alice",in-race,,16,2026-09-19T21:50:00.000Z',
      '2,2,bob,"Bob",dnf,9,,2026-09-19T14:52:00.000Z',
      '',
    ]);
  });

  it('spells an ex-aequo rank out, leaves a missing bib and a missing finish time empty, and doubles quotes in a name', () => {
    const csv = formatStandingsAsCsv(
      standingsOf([
        {
          runner: {
            editionSlug: 'lepin-2026',
            slug: 'bob',
            displayName: 'Bob "Le Vieux", Coureur',
            photoKey: null,
            bib: null,
          },
          rank: 'ex-aequo',
          status: { kind: 'dnf', outAtLoop: 0, reason: 'manual' },
          lastLoopDurationMs: null,
          lastFinishedAt: null,
        },
      ]),
    );
    expect(csv.split('\n')[1]).toBe('ex-aequo,,bob,"Bob ""Le Vieux"", Coureur",dnf,0,,');
  });

  it('writes a relay team bib with an R', () => {
    const csv = formatStandingsAsCsv(
      standingsOf([
        {
          runner: {
            editionSlug: 'lepin-2026',
            slug: 'lacustres',
            displayName: 'Les Lacustres',
            photoKey: null,
            bib: 1001,
          },
          rank: 1,
          status: { kind: 'in-race', lastLoop: 2 },
          lastLoopDurationMs: null,
          lastFinishedAt: null,
        },
      ]),
    );
    expect(csv.split('\n')[1]).toBe('1,R1,lacustres,"Les Lacustres",in-race,,2,');
  });
});

const RELAY_TEAMS: readonly Runner[] = [
  {
    editionSlug: 'lepin-2026',
    slug: 'lacustres',
    displayName: 'Les Lacustres',
    photoKey: null,
    bib: 1001,
  },
  {
    editionSlug: 'lepin-2026',
    slug: 'raclette',
    displayName: 'Team Raclette',
    photoKey: null,
    bib: 1002,
  },
];

const RELAYS = {
  relayRunnerSlugs: new Set(['lacustres', 'raclette']),
  memberNamesByAccountId: new Map([
    ['google-sub-nina', 'Nina'],
    ['google-sub-paul', 'Paul'],
  ]),
};

// @FollowsBlueprint test-pure-unit
describe('computeStandings with relay teams and runners who did not start', () => {
  it('says a runner with no punch once loop 1 has closed did not start', () => {
    const now = new Date('2026-09-19T07:30:00+02:00');
    const standings = computeStandings(EDITION, RUNNERS.slice(0, 1), [], [], now);
    expect(standings.ranked[0]?.status).toEqual({
      kind: 'dnf',
      outAtLoop: 0,
      reason: 'did-not-start',
    });
  });

  it('keeps a runner with no punch in race while loop 1 is still open', () => {
    const now = new Date('2026-09-19T06:59:00+02:00');
    const standings = computeStandings(EDITION, RUNNERS.slice(0, 1), [], [], now);
    expect(standings.ranked[0]?.status).toEqual({ kind: 'in-race', lastLoop: 0 });
  });

  it('keeps a manual withdrawal before loop 1 as manual, not as did not start', () => {
    const now = new Date('2026-09-19T07:30:00+02:00');
    const withdrawn: ManualDidNotFinish = {
      editionSlug: 'lepin-2026',
      runnerSlug: 'alice',
      outAtLoop: 0,
      reason: 'manual',
      decidedAt: now,
    };
    const standings = computeStandings(EDITION, RUNNERS.slice(0, 1), [], [withdrawn], now);
    expect(standings.ranked[0]?.status).toMatchObject({ reason: 'manual' });
  });

  it('ranks relay teams apart from solo runners, with the member who ran the latest loop', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:50:00+02:00'),
      punch('alice', 2, '2026-09-19T07:50:00+02:00'),
      punch('lacustres', 1, '2026-09-19T06:40:00+02:00', null, 'google-sub-paul'),
      punch('lacustres', 2, '2026-09-19T07:40:00+02:00', null, 'google-sub-nina'),
      punch('raclette', 1, '2026-09-19T06:45:00+02:00'),
      punch('raclette', 2, '2026-09-19T07:45:00+02:00'),
    ];
    const standings = computeStandings(
      EDITION,
      [...RUNNERS.slice(0, 1), ...RELAY_TEAMS],
      punches,
      [],
      now,
      RELAYS,
    );
    expect(standings.ranked.map((entry) => entry.runner.slug)).toEqual(['alice']);
    expect(
      standings.relayRanked.map((entry) => [
        entry.runner.slug,
        entry.rank,
        entry.currentRunnerName,
      ]),
    ).toEqual([
      ['lacustres', 1, 'Nina'],
      ['raclette', 2, null],
    ]);
    expect(standings.fastestLap.map((lap) => lap.runnerSlug)).toEqual(['alice']);
  });

  it('names the member who ran the latest loop someone is named for', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = [
      punch('lacustres', 1, '2026-09-19T06:40:00+02:00', null, 'google-sub-paul'),
      punch('lacustres', 2, '2026-09-19T07:40:00+02:00'),
    ];
    const standings = computeStandings(EDITION, RELAY_TEAMS, punches, [], now, RELAYS);
    expect(standings.relayRanked.map((entry) => entry.currentRunnerName)).toEqual(['Paul', null]);
  });

  it('keeps the race going while two relay teams are still in race', () => {
    const now = new Date('2026-09-19T07:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:50:00+02:00'),
      punch('lacustres', 1, '2026-09-19T06:40:00+02:00'),
      punch('raclette', 1, '2026-09-19T06:45:00+02:00'),
    ];
    const standings = computeStandings(
      EDITION,
      [...RUNNERS.slice(0, 1), ...RELAY_TEAMS],
      punches,
      [],
      now,
      RELAYS,
    );
    expect(standings.raceEnded).toBe(false);
  });

  it('keeps the solo winner in race while the relay field keeps racing past later tops', () => {
    const now = new Date('2026-09-19T09:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:50:00+02:00'),
      punch('bob', 1, '2026-09-19T06:52:00+02:00'),
      punch('alice', 2, '2026-09-19T07:50:00+02:00'),
      ...[1, 2, 3].flatMap((loopIndex) => [
        punch('lacustres', loopIndex, `2026-09-19T0${5 + loopIndex}:40:00+02:00`),
        punch('raclette', loopIndex, `2026-09-19T0${5 + loopIndex}:45:00+02:00`),
      ]),
    ];
    const standings = computeStandings(
      EDITION,
      [...RUNNERS.slice(0, 2), ...RELAY_TEAMS],
      punches,
      [],
      now,
      RELAYS,
    );
    expect(standings.raceEnded).toBe(false);
    expect(standings.ranked.map((entry) => entry.status)).toEqual([
      { kind: 'in-race', lastLoop: 2 },
      { kind: 'dnf', outAtLoop: 1, reason: 'late' },
    ]);
    expect(standings.relayRanked.map((entry) => entry.status.kind)).toEqual(['in-race', 'in-race']);
  });

  it('ends the race once the last solo runner and the last relay team are each a loop ahead', () => {
    const now = new Date('2026-09-19T07:30:00+02:00');
    const punches = [
      punch('alice', 1, '2026-09-19T06:50:00+02:00'),
      punch('lacustres', 1, '2026-09-19T06:40:00+02:00'),
    ];
    const standings = computeStandings(
      EDITION,
      [...RUNNERS.slice(0, 2), ...RELAY_TEAMS],
      punches,
      [],
      now,
      RELAYS,
    );
    expect(standings.raceEnded).toBe(true);
  });

  it('makes every solo runner and relay team still standing at endsAt a finisher', () => {
    const now = new Date('2026-09-19T22:30:00+02:00');
    const punches = ['alice', 'bob', 'lacustres', 'raclette'].flatMap(fullDistancePunches);
    const standings = computeStandings(
      EDITION,
      [...RUNNERS.slice(0, 2), ...RELAY_TEAMS],
      punches,
      [],
      now,
      RELAYS,
    );
    expect(standings.ranked.map((entry) => entry.status)).toEqual([
      { kind: 'finisher', lastLoop: 16 },
      { kind: 'finisher', lastLoop: 16 },
    ]);
    expect(standings.relayRanked.map((entry) => entry.status.kind)).toEqual([
      'finisher',
      'finisher',
    ]);
  });

  it('makes the runners still standing finishers once an organiser finishes the edition early', () => {
    const now = new Date('2026-09-19T08:30:00+02:00');
    const punches = ['alice', 'bob'].flatMap((slug) => [
      punch(slug, 1, '2026-09-19T06:50:00+02:00'),
      punch(slug, 2, '2026-09-19T07:50:00+02:00'),
    ]);
    const finishedEdition: RaceEdition = { ...EDITION, status: 'finished' };
    const runners = RUNNERS.slice(0, 2);
    expect(
      computeStandings(EDITION, runners, punches, [], now).ranked.map((entry) => entry.status.kind),
    ).toEqual(['in-race', 'in-race']);
    expect(
      computeStandings(finishedEdition, runners, punches, [], now).ranked.map(
        (entry) => entry.status.kind,
      ),
    ).toEqual(['finisher', 'finisher']);
  });
});
