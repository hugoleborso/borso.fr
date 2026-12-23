import { usePushSender } from '@borso/shared/notifications/web-push';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  openConnectionsForConcurrentRequests,
  organiserSessionCookie,
  runnerSessionCookie,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import { makeEdition, makeRunner } from '../../../test/fixtures';
import {
  deviceEndpoint,
  deviceIdOf,
  readSentNotifications,
  stubPushService,
  subscribeDevice,
} from '../../../test/push-utils';
import { createApp } from '../app';
import { getDatabase } from '../database/client';
import { buildDefaultEditionSettings } from '../edition/edition-settings.core';
import { seedEditionSettings } from '../edition/edition-settings.service';
import { didInsertEdition } from '../edition/edition.repository';
import { didInsertRunner } from '../runner/runner.repository';

const EDITION = 'lepin-2026';
const NOW = new Date('2026-09-19T08:30:00+02:00');
const STATIONS = [
  { id: 'col', name: 'Le col', distanceMeters: 3_200 },
  { id: 'lac', name: 'Le lac', distanceMeters: 1_500 },
];

const passagesAnswerSchema = z.object({
  passages: z.array(
    z.object({
      runnerSlug: z.string(),
      loopIndex: z.number(),
      stationId: z.string(),
      passedAt: z.string(),
      source: z.string(),
    }),
  ),
});
const errorAnswerSchema = z.object({ error: z.string() });

// @FollowsBlueprint test-back-e2e
describe('station passages', () => {
  const app = createApp();

  beforeEach(async () => {
    await truncateAllTables();
    await didInsertEdition(makeEdition({ status: 'live' }));
    await seedEditionSettings({ ...buildDefaultEditionSettings(EDITION), stations: STATIONS }, NOW);
    await didInsertRunner(getDatabase(), makeRunner('camille'));
  });

  afterEach(() => {
    usePushSender(null);
  });

  async function recordPassage(body: Record<string, unknown>, cookie: string): Promise<Response> {
    return app.request('/api/admin/passages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ editionSlug: EDITION, runnerSlug: 'camille', loopIndex: 1, ...body }),
    });
  }

  async function listPassages() {
    const answer = await app.request(`/api/editions/${EDITION}/passages`);
    return (await passagesAnswerSchema.parseAsync(await answer.json())).passages;
  }

  it('are recorded by an organiser and listed publicly by loop, then by station distance', async () => {
    const cookie = await organiserSessionCookie();
    expect(
      (await recordPassage({ stationId: 'col', passedAt: '2026-09-19T06:30:00+02:00' }, cookie))
        .status,
    ).toBe(201);
    expect(
      (await recordPassage({ stationId: 'lac', passedAt: '2026-09-19T06:15:00+02:00' }, cookie))
        .status,
    ).toBe(201);
    expect(
      (
        await recordPassage(
          { stationId: 'lac', loopIndex: 2, passedAt: '2026-09-19T07:15:00+02:00' },
          cookie,
        )
      ).status,
    ).toBe(201);

    const passages = await listPassages();
    expect(passages.map((passage) => [passage.loopIndex, passage.stationId])).toEqual([
      [1, 'lac'],
      [1, 'col'],
      [2, 'lac'],
    ]);
    expect(passages.every((passage) => passage.source === 'admin')).toBe(true);
  });

  it('refuses a passage at a station the edition does not list with 400', async () => {
    const answer = await recordPassage({ stationId: 'sommet' }, await organiserSessionCookie());
    expect(answer.status).toBe(400);
    expect(errorAnswerSchema.parse(await answer.json()).error).toBe('unknown-station');
  });

  it('answers 400, never 500, for a passage at an instant Postgres cannot hold', async () => {
    const answer = await recordPassage(
      { stationId: String(STATIONS[0]?.id), passedAt: '0000-05-15T05:00:00Z' },
      await organiserSessionCookie(),
    );
    expect(answer.status).toBe(400);
    expect(await answer.json()).toMatchObject({ success: false });
  });

  it('refuses a passage for a runner who is not in the edition with 400', async () => {
    const answer = await recordPassage(
      { stationId: 'col', runnerSlug: 'nobody' },
      await organiserSessionCookie(),
    );
    expect(answer.status).toBe(400);
    expect(errorAnswerSchema.parse(await answer.json()).error).toBe('runner-not-in-race');
  });

  it('keeps one passage per runner, loop and station', async () => {
    const cookie = await organiserSessionCookie();
    expect((await recordPassage({ stationId: 'col' }, cookie)).status).toBe(201);
    const second = await recordPassage({ stationId: 'col' }, cookie);
    expect(second.status).toBe(409);
    expect(errorAnswerSchema.parse(await second.json()).error).toBe('already-passed');
    expect(await listPassages()).toHaveLength(1);
  });

  it('keeps one passage when two organisers record the same passage at once', async () => {
    const cookie = await organiserSessionCookie();
    await openConnectionsForConcurrentRequests();
    const answers = await runWithWritesToTableHeld(
      'station_passages',
      2,
      async () =>
        await Promise.all([
          recordPassage({ stationId: 'col' }, cookie),
          recordPassage({ stationId: 'col' }, cookie),
        ]),
    );
    expect(answers.map((answer) => answer.status).toSorted((left, right) => left - right)).toEqual([
      201, 409,
    ]);
    expect(await listPassages()).toHaveLength(1);
  });

  it('are written by organisers only', async () => {
    expect((await recordPassage({ stationId: 'col' }, await runnerSessionCookie())).status).toBe(
      403,
    );
    expect(await listPassages()).toEqual([]);
  });

  it('are deleted by an organiser, and a second delete answers 404', async () => {
    const cookie = await organiserSessionCookie();
    await recordPassage({ stationId: 'col' }, cookie);
    const remove = async () =>
      app.request('/api/admin/passages', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          editionSlug: EDITION,
          runnerSlug: 'camille',
          loopIndex: 1,
          stationId: 'col',
        }),
      });
    expect((await remove()).status).toBe(200);
    expect(await listPassages()).toEqual([]);
    expect((await remove()).status).toBe(404);
  });

  it('answers 404 for the passages of an unknown edition', async () => {
    expect((await app.request('/api/editions/lepin-1999/passages')).status).toBe(404);
  });

  it('push each recorded passage to the devices following that runner', async () => {
    const send = stubPushService();
    await subscribeDevice(app, 1);
    await app.request(`/api/follows/${EDITION}/camille?deviceId=${deviceIdOf(1)}`, {
      method: 'PUT',
    });

    await recordPassage(
      { stationId: 'col', passedAt: '2026-09-19T06:30:00+02:00' },
      await organiserSessionCookie(),
    );

    expect(readSentNotifications(send)).toEqual([
      expect.objectContaining({
        endpoint: deviceEndpoint(1),
        title: 'Camille à Le col',
        tag: 'station-passage:lepin-2026:camille:1:col',
      }),
    ]);
  });
});
