import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  openConnectionsForConcurrentRequests,
  organiserSessionCookie,
  truncateAllTables,
} from '../../../test/database-utils';
import { makeEdition, makeRunner } from '../../../test/fixtures';
import { createApp } from '../app';
import { didInsertEdition } from '../edition/edition.repository';
import { didInsertRunner } from '../runner/runner.repository';
import { listEditionPunches } from './punch.service';
import { getDatabase } from '../database/client';

const punchResponseSchema = z.object({
  punch: z.object({
    id: z.string(),
    loopIndex: z.number(),
    finishedAt: z.string(),
    correctedAt: z.string().nullable(),
    voidedAt: z.string().nullable(),
  }),
});

const conflictResponseSchema = z.object({
  error: z.string(),
  punch: z.object({ id: z.string() }),
});

async function adminCookie(): Promise<string> {
  return organiserSessionCookie();
}

// @FollowsBlueprint test-back-e2e
describe('admin punch controller', () => {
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

  async function postPunch(body: { editionSlug: string; runnerSlug: string }, cookie: string) {
    return app.request('/api/admin/punches', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify(body),
    });
  }

  async function correct(cookie: string, id: string, finishedAt: string, seenFinishedAt: string) {
    return app.request(`/api/admin/punches/${id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ finishedAt, seen: { finishedAt: seenFinishedAt } }),
    });
  }

  it('persists a punch and returns it at 201', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const cookie = await adminCookie();
    const response = await postPunch({ editionSlug: 'lepin-2026', runnerSlug: 'alice' }, cookie);
    expect(response.status).toBe(201);
    const body = punchResponseSchema.parse(await response.json());
    expect(body.punch.loopIndex).toBe(1);
    expect(body.punch.voidedAt).toBeNull();
  });

  it('returns 409 when the same runner tries to punch the same loop twice', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const cookie = await adminCookie();
    const first = await postPunch({ editionSlug: 'lepin-2026', runnerSlug: 'alice' }, cookie);
    expect(first.status).toBe(201);
    const second = await postPunch({ editionSlug: 'lepin-2026', runnerSlug: 'alice' }, cookie);
    expect(second.status).toBe(409);
    const body = conflictResponseSchema.parse(await second.json());
    expect(body.punch.id).toBeTruthy();
  });

  it('refuses to register a punch without admin cookie', async () => {
    const response = await app.request('/api/admin/punches', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ editionSlug: 'lepin-2026', runnerSlug: 'alice' }),
    });
    expect(response.status).toBe(401);
  });

  it('corrects a punch (sets corrected_at)', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const cookie = await adminCookie();
    const created = await postPunch({ editionSlug: 'lepin-2026', runnerSlug: 'alice' }, cookie);
    const createdBody = punchResponseSchema.parse(await created.json());

    vi.setSystemTime(new Date('2026-09-19T06:35:00+02:00'));
    const correctedAtIso = '2026-09-19T06:33:00+02:00';
    const corrected = await app.request(`/api/admin/punches/${createdBody.punch.id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        finishedAt: correctedAtIso,
        seen: { finishedAt: createdBody.punch.finishedAt },
      }),
    });
    expect(corrected.status).toBe(200);
    const correctedBody = punchResponseSchema.parse(await corrected.json());
    expect(correctedBody.punch.finishedAt).toBe(new Date(correctedAtIso).toISOString());
    expect(correctedBody.punch.correctedAt).not.toBeNull();
    expect(await listEditionPunches('lepin-2026')).toMatchObject([
      {
        id: createdBody.punch.id,
        finishedAt: new Date(correctedAtIso),
        correctedAt: new Date('2026-09-19T06:35:00+02:00'),
      },
    ]);
  });

  it('refuses the later of two corrections made over the same time, in both orders, and keeps the first', async () => {
    const SHOWN = '2026-09-19T04:30:00.000Z';
    const EARLIER = '2026-09-19T04:20:00.000Z';
    const LATER = '2026-09-19T04:28:00.000Z';
    for (const [first, second] of [
      [EARLIER, LATER],
      [LATER, EARLIER],
    ] as const) {
      await truncateAllTables();
      await didInsertEdition(makeEdition({ status: 'live' }));
      await didInsertRunner(getDatabase(), makeRunner('alice'));
      vi.setSystemTime(new Date(SHOWN));
      const cookie = await adminCookie();
      const created = await postPunch({ editionSlug: 'lepin-2026', runnerSlug: 'alice' }, cookie);
      const { punch } = punchResponseSchema.parse(await created.json());

      expect((await correct(cookie, punch.id, first, SHOWN)).status).toBe(200);
      const refused = await correct(cookie, punch.id, second, SHOWN);
      expect(refused.status).toBe(409);
      expect(await refused.json()).toEqual({ error: 'change-conflict', fields: ['finishedAt'] });
      expect(await listEditionPunches('lepin-2026')).toMatchObject([
        { finishedAt: new Date(first) },
      ]);
      expect((await correct(cookie, punch.id, first, SHOWN)).status).toBe(200);
      expect((await correct(cookie, punch.id, second, first)).status).toBe(200);
    }
  });

  it('lets one of two corrections sent at the same instant through', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const cookie = await adminCookie();
    const created = await postPunch({ editionSlug: 'lepin-2026', runnerSlug: 'alice' }, cookie);
    const { punch } = punchResponseSchema.parse(await created.json());
    await openConnectionsForConcurrentRequests();
    const answers = await Promise.all(
      ['2026-09-19T04:20:00.000Z', '2026-09-19T04:28:00.000Z'].map(
        async (finishedAt) => await correct(cookie, punch.id, finishedAt, punch.finishedAt),
      ),
    );
    expect(answers.map(({ status }) => status).toSorted((one, other) => one - other)).toEqual([
      200, 409,
    ]);
  });

  it('answers 400, never 500, when a correction names an instant Postgres cannot hold', async () => {
    const cookie = await adminCookie();
    const created = await postPunch({ editionSlug: 'lepin-2026', runnerSlug: 'alice' }, cookie);
    const { punch } = punchResponseSchema.parse(await created.json());
    const corrected = await app.request(`/api/admin/punches/${punch.id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        finishedAt: '0000-05-15T05:00:00Z',
        seen: { finishedAt: punch.finishedAt },
      }),
    });
    expect(corrected.status).toBe(400);
  });

  it('voids a punch (sets voided_at)', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const cookie = await adminCookie();
    const created = await postPunch({ editionSlug: 'lepin-2026', runnerSlug: 'alice' }, cookie);
    const createdBody = punchResponseSchema.parse(await created.json());

    vi.setSystemTime(new Date('2026-09-19T06:40:00+02:00'));
    const voided = await app.request(`/api/admin/punches/${createdBody.punch.id}`, {
      method: 'DELETE',
      headers: { cookie },
    });
    expect(voided.status).toBe(200);
    const voidedBody = punchResponseSchema.parse(await voided.json());
    expect(voidedBody.punch.voidedAt).not.toBeNull();
  });

  it('records a manual DNF', async () => {
    vi.setSystemTime(new Date('2026-09-19T08:00:00+02:00'));
    const cookie = await adminCookie();
    const response = await app.request('/api/admin/dnfs', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        editionSlug: 'lepin-2026',
        runnerSlug: 'alice',
        outAtLoop: 2,
        reason: 'manual',
      }),
    });
    expect(response.status).toBe(201);
  });

  async function sendAdmin(method: string, path: string, body?: object) {
    return app.request(`/api/admin${path}`, {
      method,
      headers: { 'content-type': 'application/json', cookie: await adminCookie() },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }

  it('answers 404, never 500, when a punch or a catch-up names an edition that does not exist', async () => {
    const input = { editionSlug: 'no-such-edition', runnerSlug: 'alice' };
    const punched = await sendAdmin('POST', '/punches', input);
    const caughtUp = await sendAdmin('POST', '/punches/catchup', { ...input, loopIndex: 1 });
    expect([punched.status, caughtUp.status]).toEqual([404, 404]);
  });

  it('answers 400, never 500, when a correction or a void names a malformed punch id', async () => {
    const corrected = await sendAdmin('PUT', '/punches/not-a-uuid', {
      finishedAt: '2026-09-19T06:33:00+02:00',
      seen: { finishedAt: '2026-09-19T06:30:00+02:00' },
    });
    const voided = await sendAdmin('DELETE', '/punches/not-a-uuid');
    expect([corrected.status, voided.status]).toEqual([400, 400]);
  });

  it('answers 400 already-out, never 500, when a runner already out is recorded out again', async () => {
    const leaving = {
      editionSlug: 'lepin-2026',
      runnerSlug: 'alice',
      outAtLoop: 2,
      reason: 'manual',
    };
    expect((await sendAdmin('POST', '/dnfs', leaving)).status).toBe(201);
    const again = await sendAdmin('POST', '/dnfs', leaving);
    expect(again.status).toBe(400);
    expect(await again.json()).toEqual({ error: 'already-out' });
  });
});
