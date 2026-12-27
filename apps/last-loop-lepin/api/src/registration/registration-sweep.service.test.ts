import { usePushSender } from '@borso/shared/notifications/web-push';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  openConnectionsForConcurrentRequests,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import {
  postJson,
  REGISTRATION_EDITION,
  seedRegistrationEdition,
  SHOTGUN_OPENS_AT,
  signInRunner,
  testAccount,
} from '../../../test/registration-utils';
import {
  deviceEndpoint,
  readSentNotifications,
  stubPushService,
  subscribeDevice,
} from '../../../test/push-utils';
import { createApp } from '../app';
import { getDatabase } from '../database/client';
import { getEditionSettings } from '../edition/edition-settings.service';
import { withdrawRequest } from './registration-facts.service';
import { sweepRegistrations } from './registration-sweep.service';
import { didStartHolding } from './registration.repository';
import { shotgunRequestsTable } from './registration.schema';
import { settleSeats } from './seat-handover.service';
import { markRegistrationPaid } from './admin-registration.service';
import { findMyRegistration } from './registration.service';

const viewSchema = z.object({
  registration: z.object({
    requestId: z.string(),
    status: z.string(),
    deadline: z.string().nullable(),
  }),
});

const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;
const AFTER_OPENING = new Date(SHOTGUN_OPENS_AT.getTime() + 1_000);

async function readSettings() {
  return getEditionSettings(REGISTRATION_EDITION);
}

async function closeRequest(
  requestId: string,
  change: Partial<typeof shotgunRequestsTable.$inferInsert>,
) {
  await getDatabase()
    .update(shotgunRequestsTable)
    .set(change)
    .where(eq(shotgunRequestsTable.id, requestId));
}

async function readMine(name: string) {
  const registration = await findMyRegistration(
    testAccount(name).id,
    REGISTRATION_EDITION,
    new Date(),
  );
  return viewSchema.parse(JSON.parse(JSON.stringify({ registration }))).registration;
}

// @FollowsBlueprint test-repository-integration
describe('registration sweep', () => {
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
  });

  afterEach(() => {
    usePushSender(null);
  });

  async function clickAs(name: string, offsetMilliseconds: number) {
    vi.setSystemTime(new Date(AFTER_OPENING.getTime() + offsetMilliseconds));
    const cookie = await signInRunner(app, name);
    await postJson(app, '/api/shotgun-requests', cookie, {
      editionSlug: REGISTRATION_EDITION,
      kind: 'solo',
    });
    return name;
  }

  async function subscribeRunner(name: string, device: number) {
    await subscribeDevice(app, device, { cookie: await signInRunner(app, name) });
  }

  it('does nothing while no edition has opened its shotgun', async () => {
    await seedRegistrationEdition({ shotgunOpensAt: null });
    expect(await sweepRegistrations(AFTER_OPENING)).toEqual([]);
  });

  it('moves an unpaid seat to the first on the waitlist at the deadline, with a fresh 72 hours', async () => {
    await seedRegistrationEdition({ soloSeats: 1 });
    const camille = await clickAs('camille', 0);
    const louis = await clickAs('louis', 1);
    expect((await readMine(louis)).status).toBe('waitlisted');

    const atDeadline = new Date(AFTER_OPENING.getTime() + 72 * HOUR_MS);
    vi.setSystemTime(atDeadline);
    const [sweep] = await sweepRegistrations(atDeadline);
    expect(sweep).toMatchObject({ editionSlug: REGISTRATION_EDITION, released: [] });
    expect(sweep?.expired).toHaveLength(1);
    expect(sweep?.seatsWon).toHaveLength(1);

    expect((await readMine(camille)).status).toBe('expired');
    expect(await readMine(louis)).toMatchObject({
      status: 'holding',
      deadline: new Date(atDeadline.getTime() + 72 * HOUR_MS).toISOString(),
    });
  });

  it('keeps the deadline a withdrawal gave the runner it promoted, through every later sweep', async () => {
    await seedRegistrationEdition({ soloSeats: 1 });
    const camille = await clickAs('camille', 0);
    const louis = await clickAs('louis', 1);
    await subscribeRunner(louis, 2);
    const send = stubPushService();
    const atWithdrawal = new Date(AFTER_OPENING.getTime() + HOUR_MS);
    vi.setSystemTime(atWithdrawal);
    await postJson(app, '/api/me/registration/withdraw', await signInRunner(app, camille), {
      editionSlug: REGISTRATION_EDITION,
    });
    const promised = new Date(atWithdrawal.getTime() + 72 * HOUR_MS).toISOString();
    expect(await readMine(louis)).toMatchObject({ status: 'holding', deadline: promised });
    expect(readSentNotifications(send)).toEqual([
      expect.objectContaining({ endpoint: deviceEndpoint(2), title: 'Tu as une place' }),
    ]);

    const later = new Date(atWithdrawal.getTime() + 30_000);
    vi.setSystemTime(later);
    const [sweep] = await sweepRegistrations(later);
    expect(sweep?.seatsWon).toEqual([]);
    expect((await readMine(louis)).deadline).toBe(promised);
  });

  it('promotes the next runner once and pushes once when a withdrawal hands its seat over while the sweep runs', async () => {
    await seedRegistrationEdition({ soloSeats: 1 });
    const camille = await clickAs('camille', 0);
    const louis = await clickAs('louis', 1);
    await subscribeRunner(louis, 2);
    const send = stubPushService();
    const atWithdrawal = new Date(AFTER_OPENING.getTime() + 2 * HOUR_MS);
    const atSweep = new Date(atWithdrawal.getTime() + MINUTE_MS);
    const atLateHandover = new Date(atWithdrawal.getTime() + 2 * MINUTE_MS);
    vi.setSystemTime(atWithdrawal);
    await withdrawRequest((await readMine(camille)).requestId, atWithdrawal);
    await openConnectionsForConcurrentRequests();

    const [handover, [sweep], lateHandover] = await runWithWritesToTableHeld(
      'shotgun_requests',
      3,
      async () =>
        await Promise.all([
          settleSeats(readSettings, atWithdrawal),
          sweepRegistrations(atSweep),
          settleSeats(readSettings, atLateHandover),
        ]),
    );

    const writers = [
      { at: atWithdrawal, seatsWon: handover.seatsWon },
      { at: atSweep, seatsWon: sweep?.seatsWon ?? [] },
      { at: atLateHandover, seatsWon: lateHandover.seatsWon },
    ].filter((writer) => writer.seatsWon.length > 0);
    expect(writers.flatMap((writer) => writer.seatsWon)).toEqual([
      (await readMine(louis)).requestId,
    ]);
    expect(await readMine(louis)).toMatchObject({
      status: 'holding',
      deadline: new Date((writers[0]?.at.getTime() ?? 0) + 72 * HOUR_MS).toISOString(),
    });
    expect(readSentNotifications(send)).toEqual([
      expect.objectContaining({ endpoint: deviceEndpoint(2), title: 'Tu as une place' }),
    ]);
  });

  it('starts no seat that a settings save took away before the handover read the seat count again, and releases at the next sweep a seat a save took away after that read', async () => {
    await seedRegistrationEdition({ soloSeats: 1 });
    await clickAs('camille', 0);
    const louis = await clickAs('louis', 1);
    await subscribeRunner(louis, 2);
    const send = stubPushService();
    const saved = await getEditionSettings(REGISTRATION_EDITION);
    const readings = [{ ...saved, soloSeats: 2 }, saved];
    const readSettingsChangedMidway = async () => await Promise.resolve(readings.shift() ?? saved);

    const settled = await settleSeats(readSettingsChangedMidway, AFTER_OPENING);

    expect(settled.seatsWon).toEqual([]);
    expect((await readMine(louis)).status).toBe('waitlisted');
    expect(readSentNotifications(send)).toEqual([]);

    const savedAfterTheReread = async () => await Promise.resolve({ ...saved, soloSeats: 2 });
    const handedOver = await settleSeats(savedAfterTheReread, AFTER_OPENING);
    const { requestId } = await readMine(louis);
    expect(handedOver.seatsWon).toEqual([requestId]);

    const [nextSweep] = await sweepRegistrations(AFTER_OPENING);

    expect(nextSweep?.released).toEqual([requestId]);
    expect((await readMine(louis)).status).toBe('waitlisted');
  });

  it.each([
    {
      closure: 'withdrawn',
      close: (requestId: string) => withdrawRequest(requestId, AFTER_OPENING),
    },
    {
      closure: 'expired',
      close: (requestId: string) => closeRequest(requestId, { expiredAt: AFTER_OPENING }),
    },
    {
      closure: 'paid',
      close: (requestId: string) => closeRequest(requestId, { paymentStatus: 'paid' }),
    },
    {
      closure: 'refunded',
      close: (requestId: string) => closeRequest(requestId, { paymentStatus: 'refunded' }),
    },
  ])(
    'never starts the holding of a request $closure after the handover read it as first on the waitlist',
    async ({ close }) => {
      await seedRegistrationEdition({ soloSeats: 1 });
      await clickAs('camille', 0);
      const louis = await clickAs('louis', 1);
      const { requestId } = await readMine(louis);
      await close(requestId);

      expect(await didStartHolding(getDatabase(), requestId, AFTER_OPENING)).toBe(false);
    },
  );

  it('lets one of a mark-paid and an expiry racing on one seat win, never both', async () => {
    await seedRegistrationEdition({ soloSeats: 1 });
    const camille = await clickAs('camille', 0);
    const { requestId } = await readMine(camille);
    const atDeadline = new Date(AFTER_OPENING.getTime() + 72 * HOUR_MS);
    vi.setSystemTime(atDeadline);

    const [paid, swept] = await Promise.allSettled([
      markRegistrationPaid(requestId, 'google-sub-test-organiser', atDeadline),
      sweepRegistrations(atDeadline),
    ]);
    const status = (await readMine(camille)).status;
    expect(['confirmed', 'expired']).toContain(status);
    expect(paid.status === 'fulfilled').toBe(status === 'confirmed');
    expect(swept.status).toBe('fulfilled');
  });

  it('announces the opening once to the devices that asked, during the hour after it', async () => {
    const send = stubPushService();
    await seedRegistrationEdition();
    await subscribeDevice(app, 1, { wantsShotgunOpening: true });
    await subscribeDevice(app, 2);

    await sweepRegistrations(AFTER_OPENING);
    await sweepRegistrations(new Date(AFTER_OPENING.getTime() + 60_000));

    expect(readSentNotifications(send)).toEqual([
      expect.objectContaining({
        endpoint: deviceEndpoint(1),
        title: 'Le shotgun est ouvert',
        url: '/shotgun',
      }),
    ]);
  });

  it('pushes the seat to the runner it passes to, and the payment reminder once, 24 hours before the deadline', async () => {
    await seedRegistrationEdition({ soloSeats: 1 });
    const camille = await clickAs('camille', 0);
    const louis = await clickAs('louis', 1);
    await subscribeRunner(camille, 1);
    await subscribeRunner(louis, 2);
    const send = stubPushService();

    const atReminder = new Date(AFTER_OPENING.getTime() + 48 * HOUR_MS);
    vi.setSystemTime(atReminder);
    await sweepRegistrations(atReminder);
    await sweepRegistrations(new Date(atReminder.getTime() + 60_000));
    expect(readSentNotifications(send)).toEqual([
      expect.objectContaining({
        endpoint: deviceEndpoint(1),
        title: 'Plus que 24 h pour payer',
        url: '/paiement',
      }),
    ]);

    send.mockClear();
    const atDeadline = new Date(AFTER_OPENING.getTime() + 72 * HOUR_MS);
    vi.setSystemTime(atDeadline);
    await sweepRegistrations(atDeadline);
    expect(readSentNotifications(send)).toEqual([
      expect.objectContaining({
        endpoint: deviceEndpoint(2),
        title: 'Tu as une place',
        url: '/paiement',
      }),
    ]);
  });
});
