import { describe, expect, it } from 'vitest';
import {
  isRaceEndReached,
  lastLoopDurationMs,
  loopDurationMs,
  loopIndexAt,
  totalHourlyTops,
} from './race-clock.core';
import type { StandingsEdition, StandingsPunch } from './standings.types';

const EDITION: StandingsEdition = {
  slug: 'lepin-2026',
  startsAt: new Date('2026-09-19T06:00:00+02:00'),
  endsAt: new Date('2026-09-19T22:00:00+02:00'),
  intervalMinutes: 60,
  status: 'live',
};

function buildPunch(loopIndex: number, finishedAtIso: string): StandingsPunch {
  return {
    runnerSlug: 'alice',
    loopIndex,
    finishedAt: new Date(finishedAtIso),
    voidedAt: null,
    ranByAccountId: null,
  };
}

// @FollowsBlueprint test-pure-unit
describe('loopIndexAt', () => {
  it('is 0 before startsAt', () => {
    expect(loopIndexAt(EDITION, new Date('2026-09-19T05:00:00+02:00'))).toBe(0);
  });

  it('is 0 exactly at startsAt', () => {
    expect(loopIndexAt(EDITION, EDITION.startsAt)).toBe(0);
  });

  it('is 1 during the first hour after startsAt', () => {
    expect(loopIndexAt(EDITION, new Date('2026-09-19T06:45:00+02:00'))).toBe(1);
  });

  it('is 4 at 09:30', () => {
    expect(loopIndexAt(EDITION, new Date('2026-09-19T09:30:00+02:00'))).toBe(4);
  });

  it('rises by one at each top and not a millisecond before', () => {
    const justBeforeSecondTop = new Date('2026-09-19T06:59:59.999+02:00');
    const secondTop = new Date('2026-09-19T07:00:00+02:00');
    const thirdTop = new Date('2026-09-19T08:00:00+02:00');
    expect(loopIndexAt(EDITION, justBeforeSecondTop)).toBe(1);
    expect(loopIndexAt(EDITION, secondTop)).toBe(2);
    expect(loopIndexAt(EDITION, thirdTop)).toBe(3);
  });

  it('continues counting beyond endsAt for diagnostic display', () => {
    expect(loopIndexAt(EDITION, new Date('2026-09-19T23:00:00+02:00'))).toBe(18);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isRaceEndReached', () => {
  it('false before endsAt', () => {
    expect(isRaceEndReached(EDITION, new Date('2026-09-19T21:59:00+02:00'))).toBe(false);
  });

  it('true at endsAt', () => {
    expect(isRaceEndReached(EDITION, EDITION.endsAt)).toBe(true);
  });

  it('true after endsAt', () => {
    expect(isRaceEndReached(EDITION, new Date('2026-09-20T00:00:00+02:00'))).toBe(true);
  });
});

// @FollowsBlueprint test-pure-unit
describe('totalHourlyTops', () => {
  it('counts boundaries strictly inside the race window', () => {
    expect(totalHourlyTops(EDITION)).toBe(16);
  });

  it('counts only the whole intervals that fit between the start and the end', () => {
    const endingHalfAnHourLater: StandingsEdition = {
      ...EDITION,
      endsAt: new Date('2026-09-19T22:30:00+02:00'),
    };
    const ninetyMinuteLoops: StandingsEdition = { ...EDITION, intervalMinutes: 90 };
    expect(totalHourlyTops(endingHalfAnHourLater)).toBe(16);
    expect(totalHourlyTops(ninetyMinuteLoops)).toBe(10);
  });

  it('returns 0 for a degenerate edition with endsAt <= startsAt', () => {
    const degenerate: StandingsEdition = {
      ...EDITION,
      endsAt: EDITION.startsAt,
    };
    expect(totalHourlyTops(degenerate)).toBe(0);
  });
});

// @FollowsBlueprint test-pure-unit
describe('lastLoopDurationMs', () => {
  it('returns null when the runner has no punches', () => {
    expect(lastLoopDurationMs(EDITION, 'alice', [])).toBeNull();
  });

  it('returns elapsed time since startsAt for the first loop', () => {
    const punch = buildPunch(1, '2026-09-19T06:48:30+02:00');
    expect(lastLoopDurationMs(EDITION, 'alice', [punch])).toBe(48.5 * 60_000);
  });

  it('returns null when the only punch precedes startsAt', () => {
    const punch = buildPunch(1, '2026-09-19T05:30:00+02:00');
    expect(lastLoopDurationMs(EDITION, 'alice', [punch])).toBeNull();
  });

  it('measures the loop from its own hourly top, not from the previous punch', () => {
    const punches = [
      buildPunch(1, '2026-09-19T06:48:30+02:00'),
      buildPunch(2, '2026-09-19T07:51:15+02:00'),
    ];
    const runningTimeSinceTheSevenOclockTopMs = 51 * 60_000 + 15_000;
    const wallClockGapBetweenTheTwoPunchesMs = 62 * 60_000 + 45_000;

    expect(lastLoopDurationMs(EDITION, 'alice', punches)).toBe(runningTimeSinceTheSevenOclockTopMs);
    expect(lastLoopDurationMs(EDITION, 'alice', punches)).not.toBe(
      wallClockGapBetweenTheTwoPunchesMs,
    );
  });

  it('reads the deepest loop, not the last element, when punches arrive out of order', () => {
    const punches = [
      buildPunch(2, '2026-09-19T07:51:15+02:00'),
      buildPunch(1, '2026-09-19T06:48:30+02:00'),
    ];
    expect(lastLoopDurationMs(EDITION, 'alice', punches)).toBe(51 * 60_000 + 15_000);
  });

  it('ignores punches from other runners', () => {
    const punches: readonly StandingsPunch[] = [
      buildPunch(1, '2026-09-19T06:48:30+02:00'),
      { ...buildPunch(2, '2026-09-19T07:50:00+02:00'), runnerSlug: 'bob' },
    ];
    expect(lastLoopDurationMs(EDITION, 'alice', punches)).toBe(48.5 * 60_000);
  });

  it('ignores a voided punch even when it is the deepest one', () => {
    const punches: readonly StandingsPunch[] = [
      buildPunch(1, '2026-09-19T06:48:30+02:00'),
      {
        ...buildPunch(2, '2026-09-19T07:50:00+02:00'),
        voidedAt: new Date('2026-09-19T07:52:00+02:00'),
      },
    ];
    expect(lastLoopDurationMs(EDITION, 'alice', punches)).toBe(48.5 * 60_000);
  });

  it('keys the hourly top on the recorded loopIndex, not on how many punches there are', () => {
    const punchesFromARunnerWhoSkippedLoopOne = [buildPunch(2, '2026-09-19T07:48:30+02:00')];
    expect(lastLoopDurationMs(EDITION, 'alice', punchesFromARunnerWhoSkippedLoopOne)).toBe(
      48.5 * 60_000,
    );
  });
});

// @FollowsBlueprint test-pure-unit
describe('loopDurationMs', () => {
  it('returns the elapsed time from the loop boundary to finishedAt', () => {
    const punch = buildPunch(1, '2026-09-19T06:48:30+02:00');
    expect(loopDurationMs(EDITION, punch)).toBe(48.5 * 60_000);
  });

  it('returns null when finishedAt precedes the loop boundary (clock skew)', () => {
    const punch = buildPunch(1, '2026-09-19T05:30:00+02:00');
    expect(loopDurationMs(EDITION, punch)).toBeNull();
  });

  it('returns 0 when finishedAt equals the loop boundary exactly', () => {
    const punch = buildPunch(1, '2026-09-19T06:00:00+02:00');
    expect(loopDurationMs(EDITION, punch)).toBe(0);
  });
});
