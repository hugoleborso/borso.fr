import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { truncateAllTables } from '../../../test/database-utils';
import { makeEdition, makeRunner } from '../../../test/fixtures';
import { createApp } from '../app';
import { didInsertEdition } from '../edition/edition.repository';
import { didInsertRunner } from '../runner/runner.repository';
import { getDatabase } from '../database/client';

const selfPunchResponseSchema = z.object({
  punch: z.object({
    id: z.string(),
    loopIndex: z.number(),
    source: z.literal('self'),
    clientLat: z.number().nullable(),
    clientLng: z.number().nullable(),
    distanceFromCenterM: z.number().nullable(),
    userAgent: z.string().nullable(),
  }),
});

const NEAR_TRACK_START_LAT = 45.5505;
const NEAR_TRACK_START_LNG = 5.78;
const TEST_USER_AGENT = 'Mozilla/5.0 (iPhone) AppleWebKit Test';

// @FollowsBlueprint test-back-e2e
describe('self-punch controller (public, no admin middleware)', () => {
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
  });

  async function postSelfPunch(
    body: unknown,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    return app.request('/api/self-punches', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': TEST_USER_AGENT, ...headers },
      body: JSON.stringify(body),
    });
  }

  it('persists a self-punch with source="self" and 201, no admin cookie required', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const response = await postSelfPunch({
      editionSlug: 'lepin-2026',
      runnerSlug: 'alice',
      clientLat: NEAR_TRACK_START_LAT,
      clientLng: NEAR_TRACK_START_LNG,
      clientAccuracyM: 9,
    });
    expect(response.status).toBe(201);
    const body = selfPunchResponseSchema.parse(await response.json());
    expect(body.punch.source).toBe('self');
    expect(body.punch.distanceFromCenterM).toBeLessThan(100);
    expect(body.punch.userAgent).toBe(TEST_USER_AGENT);
  });

  it('accepts a POST without geo coordinates (geofence removed)', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const response = await postSelfPunch({
      editionSlug: 'lepin-2026',
      runnerSlug: 'alice',
      clientLat: null,
      clientLng: null,
      clientAccuracyM: null,
    });
    expect(response.status).toBe(201);
    const body = selfPunchResponseSchema.parse(await response.json());
    expect(body.punch.source).toBe('self');
    expect(body.punch.distanceFromCenterM).toBeNull();
  });

  it('rejects with 400 race-not-started before the race starts', async () => {
    vi.setSystemTime(new Date('2026-09-19T05:30:00+02:00'));
    const response = await postSelfPunch({
      editionSlug: 'lepin-2026',
      runnerSlug: 'alice',
      clientLat: NEAR_TRACK_START_LAT,
      clientLng: NEAR_TRACK_START_LNG,
      clientAccuracyM: null,
    });
    expect(response.status).toBe(400);
    const body = z.object({ error: z.string() }).parse(await response.json());
    expect(body.error).toBe('race-not-started');
  });

  it('returns 409 when admin already punched the same loop', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const { organiserSessionCookie } = await import('../../../test/database-utils');
    const cookie = await organiserSessionCookie();
    const adminResponse = await app.request('/api/admin/punches', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie,
      },
      body: JSON.stringify({ editionSlug: 'lepin-2026', runnerSlug: 'alice' }),
    });
    expect(adminResponse.status).toBe(201);

    const response = await postSelfPunch({
      editionSlug: 'lepin-2026',
      runnerSlug: 'alice',
      clientLat: NEAR_TRACK_START_LAT,
      clientLng: NEAR_TRACK_START_LNG,
      clientAccuracyM: null,
    });
    expect(response.status).toBe(409);
  });

  it('rejects bodies failing the zod schema with 400', async () => {
    const response = await postSelfPunch({
      editionSlug: 'lepin-2026',
      runnerSlug: 'alice',
      clientLat: 999,
      clientLng: NEAR_TRACK_START_LNG,
      clientAccuracyM: null,
    });
    expect(response.status).toBe(400);
  });
});
