import { describe, expect, it } from 'vitest';
import { planRegistrationFixture, planSeedFixture } from './test-seed.core';

const NOW = new Date('2026-06-13T14:37:24.000Z');
const HOUR_MS = 60 * 60 * 1000;

// @FollowsBlueprint test-pure-unit
describe('planSeedFixture', () => {
  it('starts the survivor fixture three whole hours before now, on a top of hour', () => {
    const plan = planSeedFixture('race-down-to-one-survivor', NOW);
    expect(plan.raceWindow.status).toBe('live');
    expect(plan.raceWindow.startsAt.getMinutes()).toBe(0);
    expect(plan.raceWindow.startsAt.getSeconds()).toBe(0);
    expect(plan.raceWindow.startsAt.getMilliseconds()).toBe(0);
    expect(NOW.getTime() - plan.raceWindow.startsAt.getTime()).toBeGreaterThanOrEqual(3 * HOUR_MS);
    expect(NOW.getTime() - plan.raceWindow.startsAt.getTime()).toBeLessThan(4 * HOUR_MS);
  });

  it('runs the survivor fixture for sixteen hours', () => {
    const plan = planSeedFixture('race-down-to-one-survivor', NOW);
    expect(plan.raceWindow.endsAt.getTime() - plan.raceWindow.startsAt.getTime()).toBe(
      16 * HOUR_MS,
    );
  });

  it('gives the survivor fixture three punches for alice and one late did-not-finish', () => {
    const plan = planSeedFixture('race-down-to-one-survivor', NOW);
    const alicePunches = plan.punches.filter((punch) => punch.runnerSlug === 'alice');
    expect(alicePunches.map((punch) => punch.loopIndex)).toEqual([1, 2, 3]);
    expect(plan.didNotFinishes).toEqual([
      {
        runnerSlug: 'dan',
        outAtLoop: 1,
        reason: 'late',
        decidedAt: new Date(plan.raceWindow.startsAt.getTime() + 2 * HOUR_MS),
      },
    ]);
  });

  it('gives every survivor-fixture runner the punches their story needs', () => {
    const plan = planSeedFixture('race-down-to-one-survivor', NOW);
    const startMs = plan.raceWindow.startsAt.getTime();
    expect(
      plan.punches.map((punch) => ({
        runnerSlug: punch.runnerSlug,
        loopIndex: punch.loopIndex,
        hoursFromStart: (punch.finishedAt.getTime() - startMs) / HOUR_MS,
      })),
    ).toEqual([
      { runnerSlug: 'alice', loopIndex: 1, hoursFromStart: 0.92 },
      { runnerSlug: 'alice', loopIndex: 2, hoursFromStart: 1.93 },
      { runnerSlug: 'alice', loopIndex: 3, hoursFromStart: 2.95 },
      { runnerSlug: 'bob', loopIndex: 1, hoursFromStart: 0.95 },
      { runnerSlug: 'bob', loopIndex: 2, hoursFromStart: 1.97 },
      { runnerSlug: 'carla', loopIndex: 1, hoursFromStart: 0.98 },
      { runnerSlug: 'dan', loopIndex: 1, hoursFromStart: 0.99 },
    ]);
  });

  it('finishes each generated loop shortly before its own top of hour', () => {
    const plan = planSeedFixture('race-finished', NOW);
    const startMs = plan.raceWindow.startsAt.getTime();
    const aliceHours = plan.punches
      .filter((punch) => punch.runnerSlug === 'alice')
      .map((punch) => (punch.finishedAt.getTime() - startMs) / HOUR_MS);
    expect(aliceHours).toEqual([0.95, 1.95, 2.95, 3.95, 4.95]);
    const bobHours = plan.punches
      .filter((punch) => punch.runnerSlug === 'bob')
      .map((punch) => (punch.finishedAt.getTime() - startMs) / HOUR_MS);
    expect(bobHours).toEqual([0.9, 1.9, 2.9]);
  });

  it('orders every survivor punch strictly inside the race window', () => {
    const plan = planSeedFixture('race-down-to-one-survivor', NOW);
    for (const punch of plan.punches) {
      expect(punch.finishedAt.getTime()).toBeGreaterThan(plan.raceWindow.startsAt.getTime());
      expect(punch.finishedAt.getTime()).toBeLessThan(plan.raceWindow.endsAt.getTime());
    }
  });

  it.each(['14:00:00', '14:37:24', '14:59:59'])(
    'sets the top fixture two minutes into the second loop, seeded at %s',
    (time) => {
      const now = new Date(`2026-06-13T${time}.000Z`);
      const { startsAt, status } = planSeedFixture('top-with-dnf-candidates', now).raceWindow;
      expect(now.getTime() - startsAt.getTime()).toBe(62 * 60 * 1000);
      expect(status).toBe('live');
    },
  );

  it('keeps every punch of the top fixture in the past', () => {
    const plan = planSeedFixture('top-with-dnf-candidates', NOW);
    expect(plan.punches.every((punch) => punch.finishedAt < NOW)).toBe(true);
  });

  it('gives the top fixture one closed loop for alice and bob and nothing else', () => {
    const plan = planSeedFixture('top-with-dnf-candidates', NOW);
    expect(plan.punches.map((punch) => punch.runnerSlug)).toEqual(['alice', 'bob']);
    expect(plan.punches.every((punch) => punch.loopIndex === 1)).toBe(true);
    expect(plan.didNotFinishes).toEqual([]);
  });

  it('ends the finished fixture five minutes before now', () => {
    const plan = planSeedFixture('race-finished', NOW);
    expect(plan.raceWindow.status).toBe('finished');
    expect(NOW.getTime() - plan.raceWindow.endsAt.getTime()).toBe(5 * 60 * 1000);
    expect(plan.raceWindow.endsAt.getTime() - plan.raceWindow.startsAt.getTime()).toBe(
      16 * HOUR_MS,
    );
  });

  it('gives the finished fixture five alice loops, three bob loops, and one carla loop', () => {
    const plan = planSeedFixture('race-finished', NOW);
    const loopsBySlug = new Map<string, number[]>();
    for (const punch of plan.punches) {
      loopsBySlug.set(punch.runnerSlug, [
        ...(loopsBySlug.get(punch.runnerSlug) ?? []),
        punch.loopIndex,
      ]);
    }
    expect(loopsBySlug.get('alice')).toEqual([1, 2, 3, 4, 5]);
    expect(loopsBySlug.get('bob')).toEqual([1, 2, 3]);
    expect(loopsBySlug.get('carla')).toEqual([1]);
  });

  it('marks bob, carla, and dan out of the finished fixture', () => {
    const plan = planSeedFixture('race-finished', NOW);
    expect(plan.didNotFinishes.map((entry) => entry.runnerSlug)).toEqual(['bob', 'carla', 'dan']);
    expect(plan.didNotFinishes.map((entry) => entry.reason)).toEqual(['late', 'late', 'manual']);
    expect(plan.didNotFinishes.map((entry) => entry.outAtLoop)).toEqual([3, 1, 0]);
  });
});

describe('planRegistrationFixture', () => {
  it('opened the shotgun a minute ago for an edition still in setup, months ahead', () => {
    const plan = planRegistrationFixture(NOW);
    expect(NOW.getTime() - plan.shotgunOpensAt.getTime()).toBe(60 * 1000);
    expect(plan.raceWindow.status).toBe('setup');
    expect(plan.raceWindow.startsAt.getTime() - NOW.getTime()).toBeGreaterThan(100 * 24 * HOUR_MS);
    expect(plan.raceWindow.endsAt.getTime() - plan.raceWindow.startsAt.getTime()).toBe(
      16 * HOUR_MS,
    );
  });
});
