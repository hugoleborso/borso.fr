import { usePushSender } from '@borso/shared/notifications/web-push';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  openConnectionsForConcurrentRequests,
  organiserSessionCookie,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import { makePunch } from '../../../test/fixtures';
import {
  postJson,
  REGISTRATION_EDITION,
  seedRegistrationEdition,
  SHOTGUN_OPENS_AT,
  signInRunner,
} from '../../../test/registration-utils';
import {
  deviceEndpoint,
  readSentNotifications,
  stubPushService,
  subscribeDevice,
} from '../../../test/push-utils';
import { createApp } from '../app';
import { getDatabase } from '../database/client';
import { didInsertPassage } from '../passage/passage.repository';
import { insertPunch } from '../punch/punch.repository';
import { listRunners } from '../runner/runner.service';
import { sweepRegistrations } from './registration-sweep.service';

const failures = vi.hoisted(() => ({ reportTaggedFailure: vi.fn() }));
vi.mock(import('../helpers/observability/error-reporting.adapter'), async (importOriginal) => ({
  ...(await importOriginal()),
  reportTaggedFailure: failures.reportTaggedFailure,
}));

const rowsSchema = z.object({
  registrations: z.array(
    z.object({
      requestId: z.string(),
      status: z.string(),
      displayName: z.string(),
      teamName: z.string().nullable(),
      teamCompleteness: z
        .object({ memberCount: z.number(), signedCount: z.number(), size: z.number() })
        .nullable(),
      paymentStatus: z.string(),
      bibLabel: z.string().nullable(),
      hasSignedWaiver: z.boolean(),
    }),
  ),
});
const settledSchema = z.object({
  registration: z.object({ paymentStatus: z.string(), runnerSlug: z.string().nullable() }),
});
const clickSchema = z.object({ registration: z.object({ requestId: z.string() }) });
const refusalSchema = z.object({ error: z.string() });

const AFTER_OPENING = new Date(SHOTGUN_OPENS_AT.getTime() + 1_000);
const HOUR_MS = 3_600_000;

// @FollowsBlueprint test-back-e2e
describe('admin registration controller', () => {
  const app = createApp();

  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  beforeEach(async () => {
    vi.setSystemTime(AFTER_OPENING);
    await truncateAllTables();
    await seedRegistrationEdition({ soloSeats: 1 });
  });

  afterEach(() => {
    usePushSender(null);
    failures.reportTaggedFailure.mockClear();
  });

  async function clickAs(name: string, body: Record<string, unknown> = { kind: 'solo' }) {
    const cookie = await signInRunner(app, name);
    const answer = await postJson(app, '/api/shotgun-requests', cookie, {
      editionSlug: REGISTRATION_EDITION,
      ...body,
    });
    return { cookie, requestId: clickSchema.parse(await answer.json()).registration.requestId };
  }

  async function listRows(cookie: string) {
    const answer = await app.request(
      `/api/admin/registrations?editionSlug=${REGISTRATION_EDITION}`,
      { headers: { cookie } },
    );
    return rowsSchema.parse(await answer.json()).registrations;
  }

  it('keeps the registrations away from a runner who is not an organiser', async () => {
    const { cookie } = await clickAs('camille');
    const answer = await app.request(
      `/api/admin/registrations?editionSlug=${REGISTRATION_EDITION}`,
      { headers: { cookie } },
    );
    expect(answer.status).toBe(403);
  });

  it('confirms a bib when an organiser marks it paid, creating the runner with the lowest free bib', async () => {
    const { requestId } = await clickAs('camille');
    const organiser = await organiserSessionCookie();
    const paid = await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    expect(paid.status).toBe(200);
    expect(settledSchema.parse(await paid.json()).registration).toEqual({
      paymentStatus: 'paid',
      runnerSlug: 'camille',
    });
    const again = await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    expect(again.status).toBe(200);
    expect(await listRunners(REGISTRATION_EDITION)).toEqual([
      expect.objectContaining({ slug: 'camille', bib: 1 }),
    ]);
    expect(await listRows(organiser)).toEqual([
      expect.objectContaining({ status: 'confirmed', bibLabel: '#1', displayName: 'camille' }),
    ]);
  });

  it('pushes the bib confirmation once to the devices of the runner, however many times it is marked paid', async () => {
    const send = stubPushService();
    const { cookie, requestId } = await clickAs('camille');
    await subscribeDevice(app, 1, { cookie });
    const organiser = await organiserSessionCookie();
    await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    expect(readSentNotifications(send)).toEqual([
      expect.objectContaining({
        endpoint: deviceEndpoint(1),
        title: 'Dossard confirmé',
        body: 'Ton dossard #1 est confirmé. Rendez-vous sur la ligne de départ.',
        url: '/confirmation',
      }),
    ]);
  });

  it('refuses to mark paid a seat whose deadline passed, and lets the organiser refund it', async () => {
    const { requestId } = await clickAs('camille');
    vi.setSystemTime(new Date(AFTER_OPENING.getTime() + 73 * HOUR_MS));
    await sweepRegistrations(new Date());
    const organiser = await organiserSessionCookie();
    const paid = await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    expect(paid.status).toBe(409);
    expect(refusalSchema.parse(await paid.json()).error).toBe('seat-expired');
    const refunded = await postJson(
      app,
      `/api/admin/registrations/${requestId}/refunded`,
      organiser,
    );
    expect(settledSchema.parse(await refunded.json()).registration.paymentStatus).toBe('refunded');
  });

  it('gives two simultaneous "Payé" taps on one request exactly one runner', async () => {
    const { requestId } = await clickAs('camille');
    const organiser = await organiserSessionCookie();
    await openConnectionsForConcurrentRequests();
    const answers = await runWithWritesToTableHeld(
      'shotgun_requests',
      2,
      async () =>
        await Promise.all([
          postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser),
          postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser),
        ]),
    );
    expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
    expect(await listRunners(REGISTRATION_EDITION)).toEqual([
      expect.objectContaining({ slug: 'camille', bib: 1 }),
    ]);
  });

  it('never leaves a withdrawn request with a runner on the roster when a withdrawal races a "Payé" tap', async () => {
    const { cookie, requestId } = await clickAs('camille');
    const organiser = await organiserSessionCookie();
    await openConnectionsForConcurrentRequests();
    const [paid, withdrawn] = await runWithWritesToTableHeld(
      'shotgun_requests',
      2,
      async () =>
        await Promise.all([
          postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser),
          postJson(app, '/api/me/registration/withdraw', cookie, {
            editionSlug: REGISTRATION_EDITION,
          }),
        ]),
    );
    expect(withdrawn.status).toBe(200);
    expect([200, 409]).toContain(paid.status);
    expect(await listRows(organiser)).toEqual([expect.objectContaining({ status: 'withdrawn' })]);
    expect(await listRunners(REGISTRATION_EDITION)).toEqual([]);
  });

  it('refuses to withdraw or refund a runner who already has a punch or a passage, and keeps the bib', async () => {
    const { requestId } = await clickAs('camille');
    const organiser = await organiserSessionCookie();
    await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    const punch = makePunch('camille', 1, '2027-05-01T07:00:00Z', {
      editionSlug: REGISTRATION_EDITION,
    });
    await insertPunch(getDatabase(), punch);
    const withdrawn = await postJson(
      app,
      `/api/admin/registrations/${requestId}/withdrawn`,
      organiser,
    );
    expect(withdrawn.status).toBe(409);
    expect(refusalSchema.parse(await withdrawn.json()).error).toBe('runner-has-raced');
    await getDatabase().execute(sql`TRUNCATE loop_punches`);
    await didInsertPassage(
      {
        editionSlug: REGISTRATION_EDITION,
        runnerSlug: 'camille',
        loopIndex: 1,
        stationId: 'col',
        passedAt: AFTER_OPENING,
        source: 'admin',
      },
      'google-sub-test-organiser',
      AFTER_OPENING,
    );
    const refunded = await postJson(
      app,
      `/api/admin/registrations/${requestId}/refunded`,
      organiser,
    );
    expect(refunded.status).toBe(409);
    expect(refusalSchema.parse(await refunded.json()).error).toBe('runner-has-raced');
    expect(await listRows(organiser)).toEqual([
      expect.objectContaining({ status: 'confirmed', bibLabel: '#1' }),
    ]);
  });

  it('tags a "Payé" tap on a request that can no longer be paid for the payment alert', async () => {
    const { requestId } = await clickAs('camille');
    const organiser = await organiserSessionCookie();
    await postJson(app, `/api/admin/registrations/${requestId}/withdrawn`, organiser);
    const paid = await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    expect(paid.status).toBe(409);
    expect(failures.reportTaggedFailure.mock.calls).toEqual([
      [{ name: 'PaymentMarkRefused', tags: { payment: 'request-withdrawn' } }],
    ]);
  });

  it('takes the runner off the roster when a paid bib is withdrawn or refunded', async () => {
    const { requestId } = await clickAs('camille');
    const organiser = await organiserSessionCookie();
    await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    const withdrawn = await postJson(
      app,
      `/api/admin/registrations/${requestId}/withdrawn`,
      organiser,
    );
    expect(settledSchema.parse(await withdrawn.json()).registration.runnerSlug).toBeNull();
    expect(await listRunners(REGISTRATION_EDITION)).toEqual([]);
    const paidAgain = await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    expect(refusalSchema.parse(await paidAgain.json()).error).toBe('request-withdrawn');
  });

  it('confirms a relay on payment alone and shows how many members signed', async () => {
    const { cookie, requestId } = await clickAs('camille', {
      kind: 'relay',
      teamName: 'Les Lents',
    });
    await postJson(app, '/api/me/waiver', cookie, {
      editionSlug: REGISTRATION_EDITION,
      textVersion: '2027-01',
    });
    const organiser = await organiserSessionCookie();
    await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    expect(await listRows(organiser)).toEqual([
      expect.objectContaining({
        status: 'confirmed',
        teamName: 'Les Lents',
        teamCompleteness: { memberCount: 1, signedCount: 1, size: 4 },
        bibLabel: 'R1',
        hasSignedWaiver: true,
      }),
    ]);
  });

  it('answers 404 for a request that does not exist and 400 for an id that is not one', async () => {
    const organiser = await organiserSessionCookie();
    const unknown = await postJson(
      app,
      '/api/admin/registrations/00000000-0000-4000-8000-000000000000/paid',
      organiser,
    );
    expect(unknown.status).toBe(404);
    expect((await postJson(app, '/api/admin/registrations/nope/paid', organiser)).status).toBe(400);
  });
});
