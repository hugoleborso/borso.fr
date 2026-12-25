import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { truncateAllTables } from '../../../test/database-utils';
import { getDatabase } from '../database/client';
import { makeEdition, makePunch, makeRunner } from '../../../test/fixtures';
import { createApp } from '../app';
import { didInsertEdition } from '../edition/edition.repository';
import { didInsertManualDidNotFinish, insertPunch } from '../punch/punch.repository';
import { didInsertRunner } from '../runner/runner.repository';

const standingsResponseSchema = z.object({
  standings: z.object({
    editionSlug: z.string(),
    raceEnded: z.boolean(),
    ranked: z.array(
      z.object({
        runner: z.object({ slug: z.string(), photoUrl: z.string().nullable() }),
        rank: z.union([z.number(), z.literal('ex-aequo')]),
        status: z.object({ kind: z.string() }),
        lastFinishedAt: z.string().nullable(),
      }),
    ),
    fastestLap: z.array(z.object({ runnerSlug: z.string(), durationMs: z.number() })),
  }),
});

const podiumResponseSchema = z.object({
  podium: z.array(
    z.object({
      runner: z.object({ slug: z.string() }),
      status: z.object({ kind: z.string() }).loose(),
    }),
  ),
  loopCount: z.number(),
  starterCount: z.number(),
  standingCount: z.number(),
});

const eventsResponseSchema = z.object({
  loopFinishes: z.array(
    z.object({ runnerSlug: z.string(), loopIndex: z.number(), finishedAt: z.string() }).strict(),
  ),
  runnersOut: z.array(z.object({ runnerSlug: z.string(), outAtLoop: z.number() }).loose()),
});

// @FollowsBlueprint test-back-e2e
describe('ranking controller', () => {
  const app = createApp();

  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  beforeEach(async () => {
    await truncateAllTables();
    await didInsertEdition(makeEdition({ status: 'live' }));
    await didInsertRunner(getDatabase(), makeRunner('alice'));
    await didInsertRunner(getDatabase(), makeRunner('bob'));
  });

  it('returns 404 on unknown edition', async () => {
    const response = await app.request('/api/standings/does-not-exist');
    expect(response.status).toBe(404);
  });

  it('returns 200 with the ranked array shape, which no browser may store and serve stale', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const response = await app.request('/api/standings/lepin-2026');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = standingsResponseSchema.parse(await response.json());
    expect(body.standings.ranked).toHaveLength(2);
  });

  it('marks identical loop+time entries as ex-aequo after race end', async () => {
    await truncateAllTables();
    await didInsertEdition(makeEdition({ status: 'live' }));
    await didInsertRunner(getDatabase(), makeRunner('alice'));
    await didInsertRunner(getDatabase(), makeRunner('bob'));
    await insertPunch(getDatabase(), makePunch('alice', 1, '2026-09-19T06:55:00.000+02:00'));
    await insertPunch(getDatabase(), makePunch('bob', 1, '2026-09-19T06:55:00.000+02:00'));

    vi.setSystemTime(new Date('2026-09-19T22:30:00+02:00'));
    const response = await app.request('/api/standings/lepin-2026');
    const body = standingsResponseSchema.parse(await response.json());
    expect(body.standings.raceEnded).toBe(true);
    expect(body.standings.ranked.every((entry) => entry.rank === 'ex-aequo')).toBe(true);
  });

  it('puts late DNF runners after the survivors', async () => {
    await truncateAllTables();
    await didInsertEdition(makeEdition({ status: 'live' }));
    await didInsertRunner(getDatabase(), makeRunner('alice'));
    await didInsertRunner(getDatabase(), makeRunner('bob'));
    await insertPunch(getDatabase(), makePunch('alice', 1, '2026-09-19T06:55:00+02:00'));
    await insertPunch(getDatabase(), makePunch('alice', 2, '2026-09-19T07:55:00+02:00'));

    vi.setSystemTime(new Date('2026-09-19T08:30:00+02:00'));
    const response = await app.request('/api/standings/lepin-2026');
    const body = standingsResponseSchema.parse(await response.json());
    expect(body.standings.ranked[0]?.runner.slug).toBe('alice');
    expect(body.standings.ranked[0]?.status.kind).toBe('finisher');
    expect(body.standings.ranked[1]?.runner.slug).toBe('bob');
    expect(body.standings.ranked[1]?.status.kind).toBe('dnf');
  });

  it('exposes photoUrl on each ranked runner when PHOTOS_CDN_HOST is set', async () => {
    const savedCdnHost = process.env.PHOTOS_CDN_HOST;
    process.env.PHOTOS_CDN_HOST = 'photos-cdn.test.example';
    try {
      await truncateAllTables();
      await didInsertEdition(makeEdition({ status: 'live' }));
      await didInsertRunner(
        getDatabase(),
        makeRunner('borso', { photoKey: 'lepin-2026/borso/x.jpg' }),
      );
      vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
      const response = await app.request('/api/standings/lepin-2026');
      const body = standingsResponseSchema.parse(await response.json());
      expect(body.standings.ranked[0]?.runner.photoUrl).toBe(
        'https://photos-cdn.test.example/lepin-2026/borso/x.jpg',
      );
    } finally {
      if (savedCdnHost === undefined) {
        delete process.env.PHOTOS_CDN_HOST;
      } else {
        process.env.PHOTOS_CDN_HOST = savedCdnHost;
      }
    }
  });

  it('surfaces fastestLap on the response body and matches the seeded record holder', async () => {
    await truncateAllTables();
    await didInsertEdition(makeEdition({ status: 'live' }));
    await didInsertRunner(getDatabase(), makeRunner('alice'));
    await didInsertRunner(getDatabase(), makeRunner('bob'));
    await insertPunch(getDatabase(), makePunch('alice', 1, '2026-09-19T06:55:00+02:00'));
    await insertPunch(getDatabase(), makePunch('bob', 1, '2026-09-19T06:58:00+02:00'));

    vi.setSystemTime(new Date('2026-09-19T07:30:00+02:00'));
    const response = await app.request('/api/standings/lepin-2026');
    const body = standingsResponseSchema.parse(await response.json());
    expect(body.standings.fastestLap).toEqual([{ runnerSlug: 'alice', durationMs: 55 * 60_000 }]);
  });

  it('exposes GET /standings/:slug/laps.csv with a header row and one row per runner', async () => {
    await truncateAllTables();
    await didInsertEdition(makeEdition({ status: 'finished' }));
    await didInsertRunner(getDatabase(), makeRunner('alice', { bib: 1 }));
    await didInsertRunner(getDatabase(), makeRunner('bob', { bib: 2 }));
    await insertPunch(getDatabase(), makePunch('alice', 1, '2026-09-19T06:55:00+02:00'));
    await insertPunch(getDatabase(), makePunch('bob', 1, '2026-09-19T06:58:00+02:00'));

    vi.setSystemTime(new Date('2026-09-21T12:00:00+02:00'));
    const response = await app.request('/api/standings/lepin-2026/laps.csv');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/csv');
    expect(response.headers.get('content-disposition')).toContain('laps-lepin-2026.csv');
    const body = await response.text();
    const lines = body.split('\n');
    expect(lines[0]?.startsWith('bib,runner_slug,display_name,B1,B2,')).toBe(true);
    expect(lines[1]?.startsWith('1,alice,')).toBe(true);
    expect(lines[1]?.includes('55:00')).toBe(true);
    expect(lines[2]?.startsWith('2,bob,')).toBe(true);
  });

  it('returns 404 on laps.csv for an unknown edition', async () => {
    const response = await app.request('/api/standings/does-not-exist/laps.csv');
    expect(response.status).toBe(404);
  });

  it('answers the podium of a finished edition with its loop and starter counts', async () => {
    await truncateAllTables();
    await didInsertEdition(makeEdition({ status: 'finished' }));
    await didInsertRunner(getDatabase(), makeRunner('alice'));
    await didInsertRunner(getDatabase(), makeRunner('bob'));
    await insertPunch(getDatabase(), makePunch('alice', 1, '2026-09-19T06:50:00+02:00'));
    await insertPunch(getDatabase(), makePunch('alice', 2, '2026-09-19T07:50:00+02:00'));
    await insertPunch(getDatabase(), makePunch('bob', 1, '2026-09-19T06:55:00+02:00'));
    vi.setSystemTime(new Date('2026-09-20T10:00:00+02:00'));

    const response = await app.request('/api/standings/lepin-2026/podium');

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toMatch(/max-age=60/);
    const body = podiumResponseSchema.parse(await response.json());
    expect(body.podium.map((entry) => entry.runner.slug)).toEqual(['alice', 'bob']);
    expect(body.loopCount).toBe(2);
    expect(body.starterCount).toBe(2);
    expect(body.standingCount).toBe(1);
    expect(body.podium[0]?.status).toEqual({ kind: 'finisher', lastLoop: 2 });
  });

  it('returns 404 on the podium of an unknown edition', async () => {
    const response = await app.request('/api/standings/does-not-exist/podium');
    expect(response.status).toBe(404);
  });

  it('lists valid loop finishes and organiser DNFs without device fields', async () => {
    const voided = makePunch('bob', 1, '2026-09-19T06:52:00+02:00', {
      voidedAt: new Date('2026-09-19T06:58:00+02:00'),
    });
    await insertPunch(getDatabase(), makePunch('alice', 1, '2026-09-19T06:50:00+02:00'));
    await insertPunch(getDatabase(), voided);
    await didInsertManualDidNotFinish(getDatabase(), {
      editionSlug: 'lepin-2026',
      runnerSlug: 'bob',
      outAtLoop: 1,
      reason: 'manual',
      decidedAt: new Date('2026-09-19T07:05:00+02:00'),
    });

    const response = await app.request('/api/standings/lepin-2026/events');

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = eventsResponseSchema.parse(await response.json());
    expect(body.loopFinishes.map((finish) => finish.runnerSlug)).toEqual(['alice']);
    expect(body.runnersOut.map((out) => out.runnerSlug)).toEqual(['bob']);
  });

  it('returns 404 on the events of an unknown edition', async () => {
    const response = await app.request('/api/standings/does-not-exist/events');
    expect(response.status).toBe(404);
  });
});
