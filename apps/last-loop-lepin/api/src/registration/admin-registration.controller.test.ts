import { usePushSender } from '@borso/shared/notifications/web-push';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  holdWritesToTable,
  openConnectionsForConcurrentRequests,
  organiserSessionCookie,
  readCookiePair,
  runSecondWhileFirstWaitsOnHold,
  runWithWritesToTableHeld,
  TEST_ORGANISER_EMAIL,
  truncateAllTables,
} from '../../../test/database-utils';
import { makePunch } from '../../../test/fixtures';
import {
  COMPLETE_PROFILE,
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
import { authAccountTable } from '@borso/shared/account-handling/account-handling-schema';
import { signUpWithPassword } from '../auth/password-account.service';
import { getDatabase } from '../database/client';
import { didInsertPassage } from '../passage/passage.repository';
import { insertPunch } from '../punch/punch.repository';
import { listEditionPassages } from '../passage/passage.service';
import { listEditionPunches, listManualDidNotFinishes } from '../punch/punch.service';
import { removeSetupEdition } from '../edition/edition.service';
import { clearEditionRunners, listRunners } from '../runner/runner.service';
import { sweepRegistrations } from './registration-sweep.service';
import { listEditionRequests } from './registration.repository';

const failures = vi.hoisted(() => ({ reportTaggedFailure: vi.fn(), isHandoverFailing: false }));
vi.mock(import('../helpers/observability/error-reporting.adapter'), async (importOriginal) => ({
  ...(await importOriginal()),
  reportTaggedFailure: failures.reportTaggedFailure,
}));
vi.mock(import('./registration.repository'), async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    didStartHolding: async (...seat: Parameters<typeof original.didStartHolding>) => {
      if (failures.isHandoverFailing) throw new Error('the database refused the handover');
      return original.didStartHolding(...seat);
    },
  };
});

const rowsSchema = z.object({
  registrations: z.array(
    z.object({
      requestId: z.string(),
      status: z.string(),
      deadline: z.string().nullable(),
      displayName: z.string(),
      teamName: z.string().nullable(),
      teamCompleteness: z
        .object({ memberCount: z.number(), signedCount: z.number(), size: z.number() })
        .nullable(),
      paymentStatus: z.string(),
      bibLabel: z.string().nullable(),
      hasSignedWaiver: z.boolean(),
      usesPassword: z.boolean(),
    }),
  ),
});
const settledSchema = z.object({
  registration: z.object({ paymentStatus: z.string(), runnerSlug: z.string().nullable() }),
});
const clickSchema = z.object({ registration: z.object({ requestId: z.string() }) });
const refusalSchema = z.object({ error: z.string() });
const amountDueSchema = z.object({
  registration: z.object({ amountDueCents: z.number().nullable() }),
});
const mineSchema = z.object({
  registration: z.object({ status: z.string(), deadline: z.string().nullable() }),
});

const PRICED_SETTINGS_INPUT = {
  organiserEmails: [TEST_ORGANISER_EMAIL],
  shotgunOpensAt: SHOTGUN_OPENS_AT.toISOString(),
  soloSeats: 1,
  relaySeats: 1,
  relayTeamSize: 4,
  relayPriceCents: 10_000,
  payeeIban: 'FR76 3000 6000 0112 3456 7890 189',
  weroHandle: null,
  whatsappUrl: 'https://chat.whatsapp.com/lepin',
  requiresLicenceOrPps: false,
  stations: [],
};

const AFTER_OPENING = new Date(SHOTGUN_OPENS_AT.getTime() + 1_000);
const HOUR_MS = 3_600_000;
const DURING_THE_RACE = new Date('2027-05-01T07:30:00Z');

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
    await seedRegistrationEdition({
      soloSeats: 1,
      stations: [{ id: 'col', name: 'Le col', distanceMeters: 3_200 }],
    });
  });

  afterEach(() => {
    usePushSender(null);
    failures.reportTaggedFailure.mockClear();
    failures.isHandoverFailing = false;
  });

  async function clickAs(name: string, body: Record<string, unknown> = { kind: 'solo' }) {
    const cookie = await signInRunner(app, name);
    const answer = await postJson(app, '/api/shotgun-requests', cookie, {
      editionSlug: REGISTRATION_EDITION,
      ...body,
    });
    return { cookie, requestId: clickSchema.parse(await answer.json()).registration.requestId };
  }

  async function readMine(cookie: string) {
    const answer = await app.request(`/api/me/registration?editionSlug=${REGISTRATION_EDITION}`, {
      headers: { cookie },
    });
    return mineSchema.parse(await answer.json()).registration;
  }

  async function saveSettings(organiser: string, overrides: Record<string, unknown>) {
    return await app.request(`/api/admin/editions/${REGISTRATION_EDITION}/settings`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: organiser },
      body: JSON.stringify({ ...PRICED_SETTINGS_INPUT, priceCents: 4_000, ...overrides }),
    });
  }

  async function holdSeatWithOneWaiting() {
    const camille = await clickAs('camille');
    vi.setSystemTime(new Date(AFTER_OPENING.getTime() + 1_000));
    const louis = await clickAs('louis');
    await subscribeDevice(app, 2, { cookie: louis.cookie });
    return { camille, louis, send: stubPushService() };
  }

  const SEAT_WON = expect.objectContaining({
    endpoint: deviceEndpoint(2),
    title: 'Tu as une place',
  });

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

  it('answers a saved payment when its runner is deleted before the bib is announced', async () => {
    const { requestId } = await clickAs('camille');
    const organiser = await organiserSessionCookie();
    await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    await clearEditionRunners(REGISTRATION_EDITION);
    const paid = await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    expect(paid.status).toBe(200);
    expect(settledSchema.parse(await paid.json()).registration.paymentStatus).toBe('paid');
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

  it('refuses to mark a seat paid while its edition is being deleted, and keeps no runner', async () => {
    const { requestId } = await clickAs('camille');
    const organiser = await organiserSessionCookie();
    await openConnectionsForConcurrentRequests();
    const [, paid] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('runners'),
      async () => {
        await removeSetupEdition(REGISTRATION_EDITION);
      },
      async () => await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser),
    );
    expect(paid.status).toBe(404);
    expect(refusalSchema.parse(await paid.json()).error).toBe('edition-not-found');
    expect(await listRunners(REGISTRATION_EDITION)).toEqual([]);
  });

  it('keeps no runner when an edition is deleted while a seat of it is being marked paid', async () => {
    const { requestId } = await clickAs('camille');
    const organiser = await organiserSessionCookie();
    await openConnectionsForConcurrentRequests();
    const [paid] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('runner_bib_claims'),
      async () => await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser),
      async () => {
        await removeSetupEdition(REGISTRATION_EDITION);
      },
    );
    expect(paid.status).toBe(200);
    expect(await listRunners(REGISTRATION_EDITION)).toEqual([]);
    const again = await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    expect(again.status).toBe(404);
  });

  it('refuses to mark a seat paid once its edition is deleted, and keeps no runner', async () => {
    const { requestId } = await clickAs('camille');
    const organiser = await organiserSessionCookie();
    await removeSetupEdition(REGISTRATION_EDITION);
    const paid = await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    expect(paid.status).toBe(404);
    expect(refusalSchema.parse(await paid.json()).error).toBe('edition-not-found');
    expect(await listRunners(REGISTRATION_EDITION)).toEqual([]);
  });

  it.each(['an organiser', 'the runner'])(
    'refuses a withdrawal %s asks for once the edition is deleted, keeps the entry and gives its seat to nobody',
    async (author) => {
      const { camille, send } = await holdSeatWithOneWaiting();
      const organiser = await organiserSessionCookie();
      await removeSetupEdition(REGISTRATION_EDITION);
      const before = await listEditionRequests(REGISTRATION_EDITION);
      const withdrawn =
        author === 'the runner'
          ? await postJson(app, '/api/me/registration/withdraw', camille.cookie, {
              editionSlug: REGISTRATION_EDITION,
            })
          : await postJson(
              app,
              `/api/admin/registrations/${camille.requestId}/withdrawn`,
              organiser,
            );
      expect(withdrawn.status).toBe(404);
      expect(refusalSchema.parse(await withdrawn.json()).error).toBe('edition-not-found');
      expect(before).toHaveLength(2);
      expect(await listEditionRequests(REGISTRATION_EDITION)).toEqual(before);
      expect(readSentNotifications(send)).toEqual([]);
    },
  );

  it('refuses a withdrawal while its edition is being deleted, and gives the seat to nobody', async () => {
    const { camille, send } = await holdSeatWithOneWaiting();
    const organiser = await organiserSessionCookie();
    const before = await listEditionRequests(REGISTRATION_EDITION);
    await openConnectionsForConcurrentRequests();
    const [, withdrawn] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('runners'),
      async () => {
        await removeSetupEdition(REGISTRATION_EDITION);
      },
      async () =>
        await postJson(app, `/api/admin/registrations/${camille.requestId}/withdrawn`, organiser),
    );
    expect(withdrawn.status).toBe(404);
    expect(await listEditionRequests(REGISTRATION_EDITION)).toEqual(before);
    expect(readSentNotifications(send)).toEqual([]);
  });

  it('records a refund once the edition is deleted, and gives its seat to nobody', async () => {
    const { camille, louis, send } = await holdSeatWithOneWaiting();
    const organiser = await organiserSessionCookie();
    await postJson(app, `/api/admin/registrations/${camille.requestId}/paid`, organiser);
    await removeSetupEdition(REGISTRATION_EDITION);
    const refunded = await postJson(
      app,
      `/api/admin/registrations/${camille.requestId}/refunded`,
      organiser,
    );
    expect(refunded.status).toBe(200);
    expect(settledSchema.parse(await refunded.json()).registration.paymentStatus).toBe('refunded');
    expect(await listEditionRequests(REGISTRATION_EDITION)).toContainEqual(
      expect.objectContaining({ id: louis.requestId, holdingSince: null }),
    );
    expect(readSentNotifications(send)).toEqual([]);
  });

  it('shows no seat of a deleted edition, to the organiser or to the runner, at every read', async () => {
    const { camille, louis } = await holdSeatWithOneWaiting();
    const organiser = await organiserSessionCookie();
    await removeSetupEdition(REGISTRATION_EDITION);
    const seatless = { status: 'waitlisted', deadline: null };
    for (const hours of [1, 2]) {
      vi.setSystemTime(new Date(AFTER_OPENING.getTime() + hours * HOUR_MS));
      expect(await listRows(organiser)).toEqual([
        expect.objectContaining({ requestId: camille.requestId, ...seatless }),
        expect.objectContaining({ requestId: louis.requestId, ...seatless }),
      ]);
      expect(await readMine(camille.cookie)).toEqual(seatless);
      expect(await readMine(louis.cookie)).toEqual(seatless);
    }
    const refunded = await postJson(
      app,
      `/api/admin/registrations/${camille.requestId}/refunded`,
      organiser,
    );
    expect(refunded.status).toBe(200);
    expect(await listRows(organiser)).toContainEqual(
      expect.objectContaining({ requestId: louis.requestId, ...seatless }),
    );
    expect(await readMine(louis.cookie)).toEqual(seatless);
  });

  it('refuses a declared transfer once the edition is deleted, and names the edition', async () => {
    const { cookie } = await clickAs('camille');
    await removeSetupEdition(REGISTRATION_EDITION);
    const answer = await postJson(app, '/api/me/registration/transfer-declared', cookie, {
      editionSlug: REGISTRATION_EDITION,
    });
    expect(answer.status).toBe(404);
    expect(refusalSchema.parse(await answer.json()).error).toBe('edition-not-found');
  });

  it('gives a freed seat to nobody while its edition is being deleted', async () => {
    const { camille, send } = await holdSeatWithOneWaiting();
    const organiser = await organiserSessionCookie();
    const waiting = (await listEditionRequests(REGISTRATION_EDITION)).filter(
      (request) => request.id !== camille.requestId,
    );
    await openConnectionsForConcurrentRequests();
    const [, refunded] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('runners'),
      async () => {
        await removeSetupEdition(REGISTRATION_EDITION);
      },
      async () =>
        await postJson(app, `/api/admin/registrations/${camille.requestId}/refunded`, organiser),
    );
    expect(refunded.status).toBe(200);
    expect(waiting).toEqual([expect.objectContaining({ holdingSince: null })]);
    expect(await listEditionRequests(REGISTRATION_EDITION)).toEqual(
      expect.arrayContaining(waiting),
    );
    expect(readSentNotifications(send)).toEqual([]);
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
      getDatabase(),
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

  async function confirmRunnerThenStartTheRace(name: string) {
    const { requestId } = await clickAs(name);
    await postJson(
      app,
      `/api/admin/registrations/${requestId}/paid`,
      await organiserSessionCookie(),
    );
    vi.setSystemTime(DURING_THE_RACE);
    const organiser = await organiserSessionCookie();
    await openConnectionsForConcurrentRequests();
    return { organiser, requestId };
  }

  it('keeps the runner and his punch when a refund races a punch of that runner', async () => {
    const { organiser, requestId } = await confirmRunnerThenStartTheRace('camille');
    const [punched, refunded] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('loop_punch_claims'),
      async () =>
        await postJson(app, '/api/admin/punches', organiser, {
          editionSlug: REGISTRATION_EDITION,
          runnerSlug: 'camille',
        }),
      async () => await postJson(app, `/api/admin/registrations/${requestId}/refunded`, organiser),
    );
    expect(punched.status).toBe(201);
    expect(refunded.status).toBe(409);
    expect(refusalSchema.parse(await refunded.json()).error).toBe('runner-has-raced');
    expect(await listRunners(REGISTRATION_EDITION)).toEqual([
      expect.objectContaining({ slug: 'camille' }),
    ]);
    expect(await listEditionPunches(REGISTRATION_EDITION)).toEqual([
      expect.objectContaining({ runnerSlug: 'camille' }),
    ]);
  });

  it('keeps the runner and his passage when a refund races a station passage of that runner', async () => {
    const { organiser, requestId } = await confirmRunnerThenStartTheRace('camille');
    const [passed, refunded] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('station_passages'),
      async () =>
        await postJson(app, '/api/admin/passages', organiser, {
          editionSlug: REGISTRATION_EDITION,
          runnerSlug: 'camille',
          loopIndex: 1,
          stationId: 'col',
        }),
      async () => await postJson(app, `/api/admin/registrations/${requestId}/refunded`, organiser),
    );
    expect(passed.status).toBe(201);
    expect(refunded.status).toBe(409);
    expect(refusalSchema.parse(await refunded.json()).error).toBe('runner-has-raced');
    expect(await listRunners(REGISTRATION_EDITION)).toEqual([
      expect.objectContaining({ slug: 'camille' }),
    ]);
    expect(await listEditionPassages(REGISTRATION_EDITION)).toEqual([
      expect.objectContaining({ runnerSlug: 'camille' }),
    ]);
  });

  it('refuses a punch or a passage on a runner whose bib was refunded', async () => {
    const { organiser, requestId } = await confirmRunnerThenStartTheRace('camille');
    await postJson(app, `/api/admin/registrations/${requestId}/refunded`, organiser);
    const punched = await postJson(app, '/api/admin/punches', organiser, {
      editionSlug: REGISTRATION_EDITION,
      runnerSlug: 'camille',
    });
    const passed = await postJson(app, '/api/admin/passages', organiser, {
      editionSlug: REGISTRATION_EDITION,
      runnerSlug: 'camille',
      loopIndex: 1,
      stationId: 'col',
    });
    expect([punched.status, passed.status]).toEqual([400, 400]);
    expect(refusalSchema.parse(await punched.json()).error).toBe('runner-not-in-race');
    expect(await listEditionPunches(REGISTRATION_EDITION)).toEqual([]);
    expect(await listEditionPassages(REGISTRATION_EDITION)).toEqual([]);
  });

  function postDidNotFinishOfCamille(organiser: string) {
    return postJson(app, '/api/admin/dnfs', organiser, {
      editionSlug: REGISTRATION_EDITION,
      runnerSlug: 'camille',
      outAtLoop: 1,
      reason: 'manual',
    });
  }

  it('keeps the runner and his did-not-finish when a refund races a did-not-finish of that runner', async () => {
    const { organiser, requestId } = await confirmRunnerThenStartTheRace('camille');
    const [stopped, refunded] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('manual_dnfs'),
      async () => await postDidNotFinishOfCamille(organiser),
      async () => await postJson(app, `/api/admin/registrations/${requestId}/refunded`, organiser),
    );
    expect(stopped.status).toBe(201);
    expect(refunded.status).toBe(409);
    expect(refusalSchema.parse(await refunded.json()).error).toBe('runner-has-raced');
    expect(await listRunners(REGISTRATION_EDITION)).toEqual([
      expect.objectContaining({ slug: 'camille' }),
    ]);
    expect(await listManualDidNotFinishes(REGISTRATION_EDITION)).toEqual([
      expect.objectContaining({ runnerSlug: 'camille' }),
    ]);
  });

  it('refuses a did-not-finish on a runner whose bib was refunded', async () => {
    const { organiser, requestId } = await confirmRunnerThenStartTheRace('camille');
    await postJson(app, `/api/admin/registrations/${requestId}/refunded`, organiser);
    const stopped = await postDidNotFinishOfCamille(organiser);
    expect(stopped.status).toBe(400);
    expect(refusalSchema.parse(await stopped.json()).error).toBe('runner-not-in-race');
    expect(await listManualDidNotFinishes(REGISTRATION_EDITION)).toEqual([]);
  });

  it('refuses to refund a runner the organisers recorded as did-not-finish, and keeps the bib', async () => {
    const { organiser, requestId } = await confirmRunnerThenStartTheRace('camille');
    await postDidNotFinishOfCamille(organiser);
    const refunded = await postJson(
      app,
      `/api/admin/registrations/${requestId}/refunded`,
      organiser,
    );
    expect(refunded.status).toBe(409);
    expect(refusalSchema.parse(await refunded.json()).error).toBe('runner-has-raced');
    expect(await listRunners(REGISTRATION_EDITION)).toEqual([
      expect.objectContaining({ slug: 'camille' }),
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

  it('keeps the amount a runner paid on the receipt after the organisers change the price', async () => {
    const { cookie, requestId } = await clickAs('camille');
    const organiser = await organiserSessionCookie();
    await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    const readAmountDue = async () => {
      const answer = await app.request(`/api/me/registration?editionSlug=${REGISTRATION_EDITION}`, {
        headers: { cookie },
      });
      return amountDueSchema.parse(await answer.json()).registration.amountDueCents;
    };
    const changePrice = async (priceCents: number | null) => {
      const answer = await app.request(`/api/admin/editions/${REGISTRATION_EDITION}/settings`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie: organiser },
        body: JSON.stringify({ ...PRICED_SETTINGS_INPUT, priceCents }),
      });
      expect(answer.status).toBe(200);
    };
    expect(await readAmountDue()).toBe(4_000);
    await changePrice(4_500);
    expect(await readAmountDue()).toBe(4_000);
    await changePrice(null);
    expect(await readAmountDue()).toBe(4_000);
  });

  it('refuses to mark a bib paid while its price is unset, and tags it for the payment alert', async () => {
    const { requestId } = await clickAs('camille');
    const organiser = await organiserSessionCookie();
    expect(
      (await saveSettings(organiser, { priceCents: null, relayPriceCents: null })).status,
    ).toBe(200);
    const paid = await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
    expect(paid.status).toBe(409);
    expect(refusalSchema.parse(await paid.json()).error).toBe('price-unset');
    expect(failures.reportTaggedFailure.mock.calls).toEqual([
      [{ name: 'PaymentMarkRefused', tags: { payment: 'price-unset' } }],
    ]);
    expect(await listRunners(REGISTRATION_EDITION)).toEqual([]);
  });

  it.each(['refunded', 'withdrawn'])(
    'hands the seat to the first on the waitlist at once when an organiser marks a seat %s',
    async (outcome) => {
      const { camille, louis, send } = await holdSeatWithOneWaiting();
      const organiser = await organiserSessionCookie();
      const atSettlement = new Date(AFTER_OPENING.getTime() + HOUR_MS);
      vi.setSystemTime(atSettlement);
      const settled = await postJson(
        app,
        `/api/admin/registrations/${camille.requestId}/${outcome}`,
        organiser,
      );
      expect(settled.status).toBe(200);
      expect(readSentNotifications(send)).toEqual([SEAT_WON]);
      vi.setSystemTime(new Date(atSettlement.getTime() + HOUR_MS));
      expect(await readMine(louis.cookie)).toEqual({
        status: 'holding',
        deadline: new Date(atSettlement.getTime() + 72 * HOUR_MS).toISOString(),
      });
    },
  );

  it('answers the refund when handing the seat over fails, reports it, and leaves the handover to the sweep', async () => {
    const { camille, louis, send } = await holdSeatWithOneWaiting();
    const organiser = await organiserSessionCookie();
    failures.isHandoverFailing = true;
    const refunded = await postJson(
      app,
      `/api/admin/registrations/${camille.requestId}/refunded`,
      organiser,
    );
    expect(refunded.status).toBe(200);
    expect(settledSchema.parse(await refunded.json()).registration.paymentStatus).toBe('refunded');
    expect(failures.reportTaggedFailure.mock.calls).toEqual([
      [
        { name: 'SeatHandoverFailed', tags: { shotgun: 'handover-failed' } },
        new Error('the database refused the handover'),
      ],
    ]);
    expect(readSentNotifications(send)).toEqual([]);

    failures.isHandoverFailing = false;
    await sweepRegistrations(new Date());
    expect(readSentNotifications(send)).toEqual([SEAT_WON]);
    expect((await readMine(louis.cookie)).status).toBe('holding');
  });

  it('hands the new seats over at once when an organiser raises the seat count', async () => {
    const { louis, send } = await holdSeatWithOneWaiting();
    const organiser = await organiserSessionCookie();
    const atRaise = new Date(AFTER_OPENING.getTime() + HOUR_MS);
    vi.setSystemTime(atRaise);
    expect((await saveSettings(organiser, { soloSeats: 2 })).status).toBe(200);
    expect(readSentNotifications(send)).toEqual([SEAT_WON]);
    vi.setSystemTime(new Date(atRaise.getTime() + HOUR_MS));
    expect(await readMine(louis.cookie)).toEqual({
      status: 'holding',
      deadline: new Date(atRaise.getTime() + 72 * HOUR_MS).toISOString(),
    });
  });

  it('marks only the rows of a password account as using a password', async () => {
    await clickAs('camille');
    await clickAs('dominique');
    await getDatabase()
      .delete(authAccountTable)
      .where(eq(authAccountTable.userId, 'google-sub-dominique'));
    const signUp = await signUpWithPassword(
      { email: 'lou@example.fr', password: 'loop after loop', displayName: 'lou' },
      new Date(),
    );
    const lou = readCookiePair(signUp.setCookieHeaders);
    await app.request('/api/me/profile', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: lou },
      body: JSON.stringify(COMPLETE_PROFILE),
    });
    await postJson(app, '/api/shotgun-requests', lou, {
      editionSlug: REGISTRATION_EDITION,
      kind: 'solo',
    });
    const rows = await listRows(await organiserSessionCookie());
    expect(Object.fromEntries(rows.map((row) => [row.displayName, row.usesPassword]))).toEqual({
      camille: false,
      dominique: false,
      lou: true,
    });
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
