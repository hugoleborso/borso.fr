import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  organiserSessionCookie,
  sessionCookieFor,
  truncateAllTables as emptyEveryTable,
} from '../../../test/database-utils';
import { makeEdition } from '../../../test/fixtures';
import { createApp } from '../app';
import { usePushSender } from '@borso/shared/notifications/web-push';
import {
  deviceIdOf,
  readSentNotifications,
  stubPushService,
  subscribeDevice,
} from '../../../test/push-utils';
import { didInsertEdition } from '../edition/edition.repository';
import { runInKeptEdition } from '../edition/edition.service';
import { didTakeTeamSlot } from '../registration/registration.repository';
import { didInsertRunner } from '../runner/runner.repository';
import { getDatabase } from '../database/client';
import { listEditionPunches } from './punch.service';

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

const ALICE = { id: 'google-sub-alice', email: 'alice@example.fr', displayName: 'Alice' };
const BASILE = { id: 'google-sub-basile', email: 'basile@example.fr', displayName: 'Basile' };
const NINA = { id: 'google-sub-nina', email: 'nina@example.fr', displayName: 'Nina' };
const RELAY_TEAM_ID = 'team-lacustres';

const NEAR_TRACK_START_LAT = 45.5505;
const NEAR_TRACK_START_LNG = 5.78;
const TEST_USER_AGENT = 'Mozilla/5.0 (iPhone) AppleWebKit Test';

// @FollowsBlueprint test-back-e2e
describe('self-punch controller (signed-in runner, relay member or organiser)', () => {
  const app = createApp();

  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterAll(() => {
    vi.useRealTimers();
    usePushSender(null);
  });

  beforeEach(async () => {
    await emptyEveryTable();
    await didInsertEdition(makeEdition({ status: 'live' }));
    await didInsertRunner(getDatabase(), {
      editionSlug: 'lepin-2026',
      slug: 'alice',
      displayName: 'Alice',
      photoKey: null,
      bib: 1,
      kind: 'solo',
      accountId: ALICE.id,
      teamId: null,
    });
    await didInsertRunner(getDatabase(), {
      editionSlug: 'lepin-2026',
      slug: 'les-lacustres',
      displayName: 'Les Lacustres',
      photoKey: null,
      bib: 1001,
      kind: 'relay',
      accountId: ALICE.id,
      teamId: RELAY_TEAM_ID,
    });
    const joinedAt = new Date('2027-01-17T12:00:00Z');
    await runInKeptEdition('lepin-2026', async (edition) => {
      await didTakeTeamSlot(edition, {
        teamId: RELAY_TEAM_ID,
        slotIndex: 1,
        accountId: ALICE.id,
        joinedAt,
      });
      await didTakeTeamSlot(edition, {
        teamId: RELAY_TEAM_ID,
        slotIndex: 2,
        accountId: NINA.id,
        joinedAt,
      });
    });
  });

  async function postSelfPunch(body: unknown, cookie: string | null): Promise<Response> {
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'user-agent': TEST_USER_AGENT,
    };
    if (cookie !== null) headers.cookie = cookie;
    return app.request('/api/self-punches', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  }

  const ALICE_PUNCH = {
    editionSlug: 'lepin-2026',
    runnerSlug: 'alice',
    clientLat: NEAR_TRACK_START_LAT,
    clientLng: NEAR_TRACK_START_LNG,
    clientAccuracyM: 9,
  };

  it('answers 401 without a session', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const response = await postSelfPunch(ALICE_PUNCH, null);
    expect(response.status).toBe(401);
    expect(await listEditionPunches('lepin-2026')).toEqual([]);
  });

  it('refuses another account with 403 and not-your-bib', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const response = await postSelfPunch(ALICE_PUNCH, await sessionCookieFor(BASILE));
    expect(response.status).toBe(403);
    const body = z.object({ error: z.string() }).parse(await response.json());
    expect(body.error).toBe('not-your-bib');
    expect(await listEditionPunches('lepin-2026')).toEqual([]);
  });

  it('persists the own punch of the runner with source="self" and 201', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const response = await postSelfPunch(ALICE_PUNCH, await sessionCookieFor(ALICE));
    expect(response.status).toBe(201);
    const body = selfPunchResponseSchema.parse(await response.json());
    expect(body.punch.source).toBe('self');
    expect(body.punch.distanceFromCenterM).toBeLessThan(100);
    expect(body.punch.userAgent).toBe(TEST_USER_AGENT);
  });

  it('accepts a punch without geo coordinates', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const response = await postSelfPunch(
      { ...ALICE_PUNCH, clientLat: null, clientLng: null, clientAccuracyM: null },
      await sessionCookieFor(ALICE),
    );
    expect(response.status).toBe(201);
    const body = selfPunchResponseSchema.parse(await response.json());
    expect(body.punch.distanceFromCenterM).toBeNull();
  });

  it('lets an organiser punch any runner', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const response = await postSelfPunch(ALICE_PUNCH, await organiserSessionCookie());
    expect(response.status).toBe(201);
  });

  it('records the relay member who ran when a member punches the team bib', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const relayPunch = { ...ALICE_PUNCH, runnerSlug: 'les-lacustres' };
    const withoutRunner = await postSelfPunch(relayPunch, await sessionCookieFor(NINA));
    expect(withoutRunner.status).toBe(403);
    expect(z.object({ error: z.string() }).parse(await withoutRunner.json()).error).toBe(
      'ran-by-required',
    );

    const response = await postSelfPunch(
      { ...relayPunch, ranBySlotIndex: 2 },
      await sessionCookieFor(NINA),
    );
    expect(response.status).toBe(201);
    const [punch] = await listEditionPunches('lepin-2026');
    expect(punch?.ranByAccountId).toBe(NINA.id);
  });

  it('rejects with 400 race-not-started before the race starts', async () => {
    vi.setSystemTime(new Date('2026-09-19T05:30:00+02:00'));
    const response = await postSelfPunch(ALICE_PUNCH, await sessionCookieFor(ALICE));
    expect(response.status).toBe(400);
    const body = z.object({ error: z.string() }).parse(await response.json());
    expect(body.error).toBe('race-not-started');
  });

  it('rejects with 400 runner-not-in-race for an unknown runner', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const response = await postSelfPunch(
      { ...ALICE_PUNCH, runnerSlug: 'nobody' },
      await sessionCookieFor(ALICE),
    );
    expect(response.status).toBe(400);
    const body = z.object({ error: z.string() }).parse(await response.json());
    expect(body.error).toBe('runner-not-in-race');
  });

  it('answers 404, never 500, for an edition that does not exist', async () => {
    await didInsertRunner(getDatabase(), {
      editionSlug: 'no-such-edition',
      slug: 'alice',
      displayName: 'Alice',
      photoKey: null,
      bib: 1,
      kind: 'solo',
      accountId: ALICE.id,
      teamId: null,
    });
    const response = await postSelfPunch(
      { ...ALICE_PUNCH, editionSlug: 'no-such-edition' },
      await organiserSessionCookie(),
    );
    expect(response.status).toBe(404);
  });

  it('returns 409 when an organiser already punched the same loop', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const adminResponse = await app.request('/api/admin/punches', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: await organiserSessionCookie() },
      body: JSON.stringify({ editionSlug: 'lepin-2026', runnerSlug: 'alice' }),
    });
    expect(adminResponse.status).toBe(201);

    const response = await postSelfPunch(ALICE_PUNCH, await sessionCookieFor(ALICE));
    expect(response.status).toBe(409);
  });

  it('pushes the finished loop to the devices following that runner', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const send = stubPushService();
    await subscribeDevice(app, 1);
    await app.request(`/api/follows/lepin-2026/alice?deviceId=${deviceIdOf(1)}`, {
      method: 'PUT',
    });

    expect((await postSelfPunch(ALICE_PUNCH, await sessionCookieFor(ALICE))).status).toBe(201);

    expect(readSentNotifications(send).map((notification) => notification.tag)).toEqual([
      'loop-finished:lepin-2026:alice:1',
    ]);
    usePushSender(null);
  });

  it('rejects bodies failing the zod schema with 400', async () => {
    const response = await postSelfPunch(
      { ...ALICE_PUNCH, clientLat: 999 },
      await sessionCookieFor(ALICE),
    );
    expect(response.status).toBe(400);
  });
});
