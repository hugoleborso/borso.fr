import { usePushSender } from '@borso/shared/notifications/web-push';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  holdReadsOfTable,
  holdWritesToTable,
  openConnectionsForConcurrentRequests,
  organiserSessionCookie,
  runSecondWhileFirstWaitsOnHold,
  runWhileWaitingOnHold,
  runWithWritesToTableHeld,
  sessionCookieFor,
  truncateAllTables,
} from '../../../test/database-utils';
import {
  COMPLETE_PROFILE,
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
import { sweepRegistrations } from './registration-sweep.service';
import { requireEditionWithin } from '../edition/edition.service';
import { updateShotgunRequest } from './registration.repository';
import {
  editionParticipantClaimsTable,
  paymentReferenceClaimsTable,
  shotgunRequestsTable,
  teamMembersTable,
  teamsTable,
} from './registration.schema';
import {
  didDeleteMoneylessEndedRequestWithin,
  didMoveParticipantClaim,
  movePaymentReferenceWithin,
} from './shotgun-claim.repository';
import { getMyRegistration } from './registration.service';
import { claimShotgunRequest } from './shotgun-claim.service';

const unclaimedRequestSchema = z.object({
  requestId: z.string(),
  editionSlug: z.string(),
  kind: z.string(),
  status: z.string(),
  rank: z.number().nullable(),
  waitlistPosition: z.number().nullable(),
  claimDeadline: z.string().nullable(),
  claimToken: z.string(),
});
const unclaimedSchema = z.object({ unclaimedRequest: unclaimedRequestSchema });
const lookupSchema = z.object({ unclaimedRequests: z.array(unclaimedRequestSchema) });

const registrationSchema = z.object({
  registration: z.object({
    requestId: z.string(),
    role: z.string(),
    status: z.string(),
    rank: z.number().nullable(),
    deadline: z.string().nullable(),
    paymentReference: z.string(),
    team: z.object({ name: z.string(), code: z.string() }).nullable(),
  }),
});

const refusalSchema = z.object({ error: z.string() });
const adminRowsSchema = z.object({
  registrations: z.array(
    z.object({ requestId: z.string(), status: z.string(), displayName: z.string() }),
  ),
});

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const AFTER_OPENING = new Date(SHOTGUN_OPENS_AT.getTime() + 1_000);
const FORGED_TOKEN = 'A'.repeat(43);

function atOffset(milliseconds: number): Date {
  return new Date(AFTER_OPENING.getTime() + milliseconds);
}

async function expectRefusals(answers: readonly Response[], reason: string) {
  for (const answer of answers) {
    expect(answer.status).toBe(422);
    expect(refusalSchema.parse(await answer.json()).error).toBe(reason);
  }
}

async function readStoredRows() {
  const database = getDatabase();
  return {
    requests: await database.select().from(shotgunRequestsTable),
    references: await database.select().from(paymentReferenceClaimsTable),
    teams: await database.select().from(teamsTable),
    teamMembers: await database.select().from(teamMembersTable),
  };
}

// @FollowsBlueprint test-back-e2e
describe('shotgun claim', () => {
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

  async function clickSignedOut(offset: number, body: Record<string, unknown> = { kind: 'solo' }) {
    vi.setSystemTime(atOffset(offset));
    const answer = await app.request('/api/shotgun-requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ editionSlug: REGISTRATION_EDITION, ...body }),
    });
    expect(answer.status).toBe(201);
    return unclaimedSchema.parse(await answer.json()).unclaimedRequest;
  }

  async function lookUpClicks(clicks: readonly { requestId: string; claimToken: string }[]) {
    const answer = await app.request('/api/shotgun-requests/lookup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ editionSlug: REGISTRATION_EDITION, clicks }),
    });
    expect(answer.status).toBe(200);
    return lookupSchema.parse(await answer.json()).unclaimedRequests;
  }

  async function clickSignedIn(name: string, offset: number) {
    vi.setSystemTime(atOffset(offset));
    await postJson(app, '/api/shotgun-requests', await signInRunner(app, name), {
      editionSlug: REGISTRATION_EDITION,
      kind: 'solo',
    });
  }

  async function claim(cookie: string, requestId: string, claimToken: string) {
    return postJson(app, `/api/shotgun-requests/${requestId}/claim`, cookie, { claimToken });
  }

  async function readMine(cookie: string) {
    const answer = await app.request(`/api/me/registration?editionSlug=${REGISTRATION_EDITION}`, {
      headers: { cookie },
    });
    return registrationSchema.parse(await answer.json()).registration;
  }

  async function withdrawMine(cookie: string) {
    const answer = await postJson(app, '/api/me/registration/withdraw', cookie, {
      editionSlug: REGISTRATION_EDITION,
    });
    expect(answer.status).toBe(200);
  }

  async function readAdminRows() {
    const answer = await app.request(
      `/api/admin/registrations?editionSlug=${REGISTRATION_EDITION}`,
      { headers: { cookie: await organiserSessionCookie() } },
    );
    return adminRowsSchema.parse(await answer.json()).registrations;
  }

  it('takes a signed-out click, holds its seat from the click and answers its claim token', async () => {
    await seedRegistrationEdition();
    const click = await clickSignedOut(0);
    expect(click).toMatchObject({
      editionSlug: REGISTRATION_EDITION,
      kind: 'solo',
      status: 'holding',
      rank: 1,
      waitlistPosition: null,
      claimDeadline: atOffset(10 * MINUTE_MS).toISOString(),
    });
    expect(click.claimToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const seats = await app.request(`/api/editions/${REGISTRATION_EDITION}/registration`);
    expect(await seats.json()).toMatchObject({ registration: { soloSeatsLeft: 1 } });
  });

  it('answers a signed-out click past the seats with its place on the waiting list', async () => {
    await seedRegistrationEdition({ soloSeats: 1 });
    await clickSignedIn('camille', 0);
    expect(await clickSignedOut(1)).toMatchObject({
      status: 'waitlisted',
      rank: 2,
      waitlistPosition: 1,
    });
  });

  it('refuses a signed-out click before the opening, with the opening time', async () => {
    await seedRegistrationEdition();
    vi.setSystemTime(new Date(SHOTGUN_OPENS_AT.getTime() - 1_000));
    const answer = await app.request('/api/shotgun-requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ editionSlug: REGISTRATION_EDITION, kind: 'solo' }),
    });
    expect(answer.status).toBe(409);
    expect(await answer.json()).toEqual({
      error: 'shotgun-not-open',
      opensAt: SHOTGUN_OPENS_AT.toISOString(),
    });
  });

  it('moves a claimed click to the account, with its rank and the 72 hours from the click', async () => {
    await seedRegistrationEdition();
    const click = await clickSignedOut(0);
    vi.setSystemTime(atOffset(5 * MINUTE_MS));
    const camille = await sessionCookieFor(testAccount('camille'));
    const answer = await claim(camille, click.requestId, click.claimToken);
    expect(answer.status).toBe(200);
    const expected = {
      requestId: click.requestId,
      role: 'solo',
      status: 'holding',
      rank: 1,
      deadline: atOffset(72 * HOUR_MS).toISOString(),
    };
    expect(registrationSchema.parse(await answer.json()).registration).toMatchObject(expected);
    expect(await readMine(camille)).toMatchObject(expected);
    const again = await claim(camille, click.requestId, click.claimToken);
    expect(again.status).toBe(200);
  });

  it('keeps the seat a signed-out winner holds when the click is claimed, and never bumps a later winner', async () => {
    await seedRegistrationEdition();
    const click = await clickSignedOut(0);
    await clickSignedIn('louis', 1);
    await clickSignedIn('zoe', 2);
    vi.setSystemTime(atOffset(9 * MINUTE_MS));
    const camille = await sessionCookieFor(testAccount('camille'));
    await claim(camille, click.requestId, click.claimToken);
    expect(await readMine(camille)).toMatchObject({ status: 'holding', rank: 1 });
    expect(await readMine(await signInRunner(app, 'louis'))).toMatchObject({
      status: 'holding',
      rank: 2,
    });
    expect(await readMine(await signInRunner(app, 'zoe'))).toMatchObject({
      status: 'waitlisted',
      rank: 3,
    });
  });

  it('loses a click nobody claims at its deadline and pushes its seat to the next in line', async () => {
    await seedRegistrationEdition({ soloSeats: 1 });
    const click = await clickSignedOut(0);
    const waiting = await clickSignedOut(1);
    await clickSignedIn('louis', 2);
    await subscribeDevice(app, 1, { cookie: await signInRunner(app, 'louis') });
    const send = stubPushService();

    const atDeadline = atOffset(10 * MINUTE_MS);
    vi.setSystemTime(atDeadline);
    const [sweep] = await sweepRegistrations(atDeadline);
    expect(sweep?.lost).toEqual([click.requestId]);
    expect(sweep?.seatsWon).toEqual([waiting.requestId]);
    expect(send).not.toHaveBeenCalled();

    const atSecondDeadline = atOffset(10 * MINUTE_MS + 1);
    vi.setSystemTime(atSecondDeadline);
    const [second] = await sweepRegistrations(atSecondDeadline);
    expect(second?.lost).toEqual([waiting.requestId]);
    expect(readSentNotifications(send).map((sent) => sent.endpoint)).toEqual([deviceEndpoint(1)]);
    expect((await readAdminRows()).map((row) => row.requestId)).toHaveLength(1);

    const late = await claim(
      await sessionCookieFor(testAccount('camille')),
      click.requestId,
      click.claimToken,
    );
    expect(late.status).toBe(404);
    expect(refusalSchema.parse(await late.json()).error).toBe('request-not-found');
  });

  it('refuses a claim one millisecond past the deadline the sweep has not reached yet', async () => {
    await seedRegistrationEdition();
    const click = await clickSignedOut(0);
    vi.setSystemTime(atOffset(10 * MINUTE_MS));
    const late = await claim(
      await sessionCookieFor(testAccount('camille')),
      click.requestId,
      click.claimToken,
    );
    expect(late.status).toBe(409);
    expect(refusalSchema.parse(await late.json()).error).toBe('claim-expired');
  });

  it('refuses a forged token, an unknown request and a click another account claimed', async () => {
    await seedRegistrationEdition();
    const click = await clickSignedOut(0);
    const camille = await sessionCookieFor(testAccount('camille'));
    const louis = await sessionCookieFor(testAccount('louis'));

    const forged = await claim(camille, click.requestId, FORGED_TOKEN);
    expect(forged.status).toBe(403);
    expect(refusalSchema.parse(await forged.json()).error).toBe('claim-token-invalid');

    const unknown = await claim(camille, crypto.randomUUID(), click.claimToken);
    expect(unknown.status).toBe(404);

    expect((await claim(camille, click.requestId, click.claimToken)).status).toBe(200);
    const stolen = await claim(louis, click.requestId, click.claimToken);
    expect(stolen.status).toBe(409);
    expect(refusalSchema.parse(await stolen.json()).error).toBe('click-already-claimed');
  });

  it('asks for a signed-in account and a well-formed token before a claim', async () => {
    await seedRegistrationEdition();
    const click = await clickSignedOut(0);
    const anonymous = await app.request(`/api/shotgun-requests/${click.requestId}/claim`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ claimToken: click.claimToken }),
    });
    expect(anonymous.status).toBe(401);
    const camille = await sessionCookieFor(testAccount('camille'));
    expect((await claim(camille, click.requestId, 'short')).status).toBe(400);
  });

  it('creates the relay team at the claim, under the team name of the click', async () => {
    await seedRegistrationEdition();
    const click = await clickSignedOut(0, { kind: 'relay', teamName: 'Les Lents' });
    const camille = await sessionCookieFor(testAccount('camille'));
    const answer = await claim(camille, click.requestId, click.claimToken);
    expect(registrationSchema.parse(await answer.json()).registration).toMatchObject({
      role: 'relay-captain',
      status: 'holding',
      team: { name: 'Les Lents' },
    });
  });

  it('shows an unclaimed click to the organisers with no name, and refuses to mark it paid', async () => {
    await seedRegistrationEdition();
    const click = await clickSignedOut(0);
    expect(await readAdminRows()).toEqual([
      expect.objectContaining({ requestId: click.requestId, status: 'holding', displayName: '' }),
    ]);
    const paid = await postJson(
      app,
      `/api/admin/registrations/${click.requestId}/paid`,
      await organiserSessionCookie(),
    );
    expect(paid.status).toBe(409);
    expect(refusalSchema.parse(await paid.json()).error).toBe('request-unclaimed');
  });

  async function claimSignedOutClick() {
    const click = await clickSignedOut(0);
    const camille = await sessionCookieFor(testAccount('camille'));
    expect((await claim(camille, click.requestId, click.claimToken)).status).toBe(200);
    const organiser = await organiserSessionCookie();
    return {
      declareTransfer: async () =>
        postJson(app, '/api/me/registration/transfer-declared', camille, {
          editionSlug: REGISTRATION_EDITION,
        }),
      markPaid: async () =>
        postJson(app, `/api/admin/registrations/${click.requestId}/paid`, organiser),
    };
  }

  it('refuses the transfer declaration of a claimed click until the runner details are complete', async () => {
    await seedRegistrationEdition();
    const { declareTransfer } = await claimSignedOutClick();
    await expectRefusals([await declareTransfer()], 'profile-incomplete');
    await signInRunner(app, 'camille');
    expect((await declareTransfer()).status).toBe(200);
  });

  it('refuses the transfer declaration of a claimed click without the licence the edition asks for', async () => {
    await seedRegistrationEdition({ requiresLicenceOrPps: true });
    const { declareTransfer } = await claimSignedOutClick();
    await signInRunner(app, 'camille');
    await expectRefusals([await declareTransfer()], 'licence-required');
    await signInRunner(app, 'camille', { ...COMPLETE_PROFILE, licenceOrPpsNumber: 'PPS-123' });
    expect((await declareTransfer()).status).toBe(200);
  });

  it('lets an organiser holding the money mark a claimed click paid whatever the runner details', async () => {
    await seedRegistrationEdition({ requiresLicenceOrPps: true });
    const { markPaid } = await claimSignedOutClick();
    expect((await markPaid()).status).toBe(200);
  });

  it.each([
    { order: 'the newer token first', tokens: ['newer', 'older'] as const },
    { order: 'the older token first', tokens: ['older', 'newer'] as const },
  ])(
    'keeps the oldest click of an account that claims two tokens, with $order',
    async ({ tokens }) => {
      await seedRegistrationEdition();
      const clicks = { older: await clickSignedOut(0), newer: await clickSignedOut(1) };
      const camille = await sessionCookieFor(testAccount('camille'));
      vi.setSystemTime(atOffset(2 * MINUTE_MS));
      for (const token of tokens) {
        const answer = await claim(camille, clicks[token].requestId, clicks[token].claimToken);
        expect(answer.status).toBe(200);
      }
      expect(await readMine(camille)).toMatchObject({
        requestId: clicks.older.requestId,
        status: 'holding',
        rank: 1,
      });
      const statusById = Object.fromEntries(
        (await readAdminRows()).map((row) => [row.requestId, row.status]),
      );
      expect(statusById).toEqual({
        [clicks.older.requestId]: 'holding',
        [clicks.newer.requestId]: 'withdrawn',
      });
    },
  );

  it('keeps the click a signed-in runner made before a click the same person claims later', async () => {
    await seedRegistrationEdition();
    await clickSignedIn('camille', 0);
    const click = await clickSignedOut(1);
    const camille = await signInRunner(app, 'camille');
    const mine = await readMine(camille);
    expect((await claim(camille, click.requestId, click.claimToken)).status).toBe(200);
    expect(await readMine(camille)).toMatchObject({ requestId: mine.requestId, status: 'holding' });
  });

  it('claims one token once when two accounts send it at once', async () => {
    await seedRegistrationEdition();
    const click = await clickSignedOut(0);
    const camille = await sessionCookieFor(testAccount('camille'));
    const louis = await sessionCookieFor(testAccount('louis'));
    await openConnectionsForConcurrentRequests();
    const answers = await runWithWritesToTableHeld(
      'edition_participant_claims',
      2,
      async () =>
        await Promise.all([
          claim(camille, click.requestId, click.claimToken),
          claim(louis, click.requestId, click.claimToken),
        ]),
    );
    expect(answers.map((answer) => answer.status).toSorted((left, right) => left - right)).toEqual([
      200, 409,
    ]);
    expect(await getDatabase().select().from(editionParticipantClaimsTable)).toHaveLength(1);
  });

  it('keeps one click for an account that claims two tokens at once', async () => {
    await seedRegistrationEdition();
    const older = await clickSignedOut(0);
    const newer = await clickSignedOut(1);
    const camille = await sessionCookieFor(testAccount('camille'));
    await openConnectionsForConcurrentRequests();
    const answers = await runWithWritesToTableHeld(
      'edition_participant_claims',
      2,
      async () =>
        await Promise.all([
          claim(camille, newer.requestId, newer.claimToken),
          claim(camille, older.requestId, older.claimToken),
        ]),
    );
    expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
    expect(await getDatabase().select().from(editionParticipantClaimsTable)).toEqual([
      expect.objectContaining({
        accountId: testAccount('camille').id,
        shotgunRequestId: older.requestId,
      }),
    ]);
    expect(await readMine(camille)).toMatchObject({ requestId: older.requestId });
  });

  it('keeps one request for an account that claims two clicks at once while it holds a signed-in click', async () => {
    await seedRegistrationEdition();
    const older = await clickSignedOut(0);
    const newer = await clickSignedOut(1);
    await clickSignedIn('camille', 2);
    const camille = await signInRunner(app, 'camille');
    const signedIn = await readMine(camille);
    await openConnectionsForConcurrentRequests();
    const answers = await runWithWritesToTableHeld(
      'edition_participant_claims',
      2,
      async () =>
        await Promise.all([
          claim(camille, older.requestId, older.claimToken),
          claim(camille, newer.requestId, newer.claimToken),
        ]),
    );
    expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
    const statusById = Object.fromEntries(
      (await readAdminRows()).map((row) => [row.requestId, row.status]),
    );
    expect(statusById).toEqual({
      [older.requestId]: 'holding',
      [newer.requestId]: 'withdrawn',
      [signedIn.requestId]: 'withdrawn',
    });
    expect(await readMine(camille)).toMatchObject({ requestId: older.requestId });
  });

  it('keeps a held solo seat over an older relay click on the waiting list', async () => {
    await seedRegistrationEdition({ relaySeats: 1 });
    await postJson(app, '/api/shotgun-requests', await signInRunner(app, 'louis'), {
      editionSlug: REGISTRATION_EDITION,
      kind: 'relay',
      teamName: 'Les Rapides',
    });
    const relay = await clickSignedOut(1, { kind: 'relay', teamName: 'Les Lents' });
    expect(relay.status).toBe('waitlisted');
    await clickSignedIn('camille', 2);
    const camille = await signInRunner(app, 'camille');
    const solo = await readMine(camille);
    expect((await claim(camille, relay.requestId, relay.claimToken)).status).toBe(200);
    expect(await readMine(camille)).toMatchObject({
      requestId: solo.requestId,
      status: 'holding',
    });
    const statusById = Object.fromEntries(
      (await readAdminRows()).map((row) => [row.requestId, row.status]),
    );
    expect(statusById[relay.requestId]).toBe('withdrawn');
  });

  it('draws the payment reference at the claim, never at a signed-out click', async () => {
    await seedRegistrationEdition();
    const click = await clickSignedOut(0);
    expect(await getDatabase().select().from(paymentReferenceClaimsTable)).toEqual([]);
    const camille = await sessionCookieFor(testAccount('camille'));
    expect((await claim(camille, click.requestId, click.claimToken)).status).toBe(200);
    expect(await getDatabase().select().from(paymentReferenceClaimsTable)).toEqual([
      expect.objectContaining({ shotgunRequestId: click.requestId }),
    ]);
  });

  it('reads the live status of a signed-out click by its token', async () => {
    await seedRegistrationEdition({ soloSeats: 1 });
    await clickSignedIn('louis', 0);
    const click = await clickSignedOut(1);
    expect(click.status).toBe('waitlisted');
    const louis = await readMine(await signInRunner(app, 'louis'));
    await postJson(
      app,
      `/api/admin/registrations/${louis.requestId}/withdrawn`,
      await organiserSessionCookie(),
    );
    const forged = { requestId: click.requestId, claimToken: FORGED_TOKEN };
    const unknown = { requestId: crypto.randomUUID(), claimToken: click.claimToken };
    expect(await lookUpClicks([click, forged, unknown])).toEqual([
      expect.objectContaining({
        requestId: click.requestId,
        status: 'holding',
        rank: 1,
        waitlistPosition: null,
        claimToken: click.claimToken,
      }),
    ]);
    const camille = await sessionCookieFor(testAccount('camille'));
    await claim(camille, click.requestId, click.claimToken);
    expect(await lookUpClicks([click])).toEqual([]);
  });

  it('claims every click a browser kept in two tabs and keeps the best of them', async () => {
    await seedRegistrationEdition({ soloSeats: 1 });
    const held = await clickSignedOut(0);
    await clickSignedIn('louis', 1);
    const waitlisted = await clickSignedOut(2);
    expect((await lookUpClicks([held, waitlisted])).map((click) => click.status)).toEqual([
      'holding',
      'waitlisted',
    ]);
    const camille = await sessionCookieFor(testAccount('camille'));
    expect((await claim(camille, waitlisted.requestId, waitlisted.claimToken)).status).toBe(200);
    expect((await claim(camille, held.requestId, held.claimToken)).status).toBe(200);
    expect(await readMine(camille)).toMatchObject({ requestId: held.requestId, status: 'holding' });
    expect(await lookUpClicks([waitlisted, held])).toEqual([]);
  });

  it('lets a runner whose place ended click and claim again, under one reference and one stored request', async () => {
    await seedRegistrationEdition();
    const camille = await signInRunner(app, 'camille');
    const references = new Set<string>();
    for (const round of [1, 2, 3]) {
      const click = await clickSignedOut(round * MINUTE_MS);
      const answer = await claim(camille, click.requestId, click.claimToken);
      expect(answer.status).toBe(200);
      const claimed = registrationSchema.parse(await answer.json()).registration;
      expect(claimed).toMatchObject({ requestId: click.requestId, status: 'holding' });
      references.add(claimed.paymentReference);
      await withdrawMine(camille);
      const stored = await readStoredRows();
      expect(stored.requests).toHaveLength(1);
      expect(stored.references).toEqual([
        { reference: claimed.paymentReference, shotgunRequestId: click.requestId },
      ]);
    }
    expect(references.size).toBe(1);
    vi.setSystemTime(atOffset(4 * MINUTE_MS));
    const again = await postJson(app, '/api/shotgun-requests', camille, {
      editionSlug: REGISTRATION_EDITION,
      kind: 'solo',
    });
    expect(again.status).toBe(201);
    const mine = await readMine(camille);
    expect(mine).toMatchObject({ status: 'holding', paymentReference: [...references][0] });
    const stored = await readStoredRows();
    expect(stored.requests.map((request) => request.id)).toEqual([mine.requestId]);
    expect(stored.references).toEqual([
      { reference: mine.paymentReference, shotgunRequestId: mine.requestId },
    ]);
  });

  it('ranks the click of a runner whose place ended from its own time, and refuses a runner with a bib', async () => {
    await seedRegistrationEdition({ soloSeats: 1 });
    await clickSignedIn('camille', 0);
    const camille = await signInRunner(app, 'camille');
    await withdrawMine(camille);
    await clickSignedIn('louis', 1);
    await clickSignedIn('camille', 2);
    expect(await readMine(camille)).toMatchObject({ status: 'waitlisted', rank: 2 });
    const louis = await readMine(await signInRunner(app, 'louis'));
    const organiser = await organiserSessionCookie();
    expect(
      (await postJson(app, `/api/admin/registrations/${louis.requestId}/paid`, organiser)).status,
    ).toBe(200);
    const bib = await postJson(app, '/api/shotgun-requests', await signInRunner(app, 'louis'), {
      editionSlug: REGISTRATION_EDITION,
      kind: 'solo',
    });
    expect(bib.status).toBe(409);
    expect(refusalSchema.parse(await bib.json()).error).toBe('already-registered');
  });

  it('keeps one live place for an account whose place ended when it claims two clicks at once', async () => {
    await seedRegistrationEdition();
    await clickSignedIn('camille', 0);
    const camille = await signInRunner(app, 'camille');
    const ended = await readMine(camille);
    await withdrawMine(camille);
    const older = await clickSignedOut(1);
    const newer = await clickSignedOut(2);
    await openConnectionsForConcurrentRequests();
    const answers = await runWithWritesToTableHeld(
      'edition_participant_claims',
      2,
      async () =>
        await Promise.all([
          claim(camille, older.requestId, older.claimToken),
          claim(camille, newer.requestId, newer.claimToken),
        ]),
    );
    expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
    const live = (await readAdminRows()).filter((row) =>
      ['holding', 'waitlisted'].includes(row.status),
    );
    expect(live.map((row) => row.requestId)).toEqual([older.requestId]);
    expect(await readMine(camille)).toMatchObject({
      requestId: older.requestId,
      paymentReference: ended.paymentReference,
    });
    expect((await readStoredRows()).references).toHaveLength(1);
  });

  it('claims a click again from the start when another claim deletes the ended place it had read', async () => {
    await seedRegistrationEdition();
    await clickSignedIn('camille', 0);
    const camille = await signInRunner(app, 'camille');
    const ended = await readMine(camille);
    await withdrawMine(camille);
    const older = await clickSignedOut(1);
    const newer = await clickSignedOut(2);
    await openConnectionsForConcurrentRequests();
    const [endedClaim] = await getDatabase().select().from(editionParticipantClaimsTable);
    if (endedClaim === undefined) throw new Error('the ended place holds no participant claim');
    const { accountId } = endedClaim;

    const claimed = await runWhileWaitingOnHold(
      holdReadsOfTable('edition_settings'),
      async () =>
        await claimShotgunRequest(accountId, newer.requestId, newer.claimToken, new Date()),
      async (transaction) => {
        const edition = await requireEditionWithin(transaction, REGISTRATION_EDITION);
        const olderClaim = {
          ...endedClaim,
          role: 'solo',
          shotgunRequestId: older.requestId,
        } as const;
        await didMoveParticipantClaim(edition, olderClaim, ended.requestId);
        await movePaymentReferenceWithin(edition, ended.paymentReference, older.requestId);
        await updateShotgunRequest(edition, older.requestId, {
          accountId,
          claimDeadline: null,
          paymentReference: ended.paymentReference,
        });
        await didDeleteMoneylessEndedRequestWithin(edition, ended.requestId, accountId);
      },
    );

    expect(claimed).toMatchObject({
      requestId: older.requestId,
      status: 'holding',
      paymentReference: ended.paymentReference,
    });
  });

  it('shows an account the click it keeps when another claim moves its place while it is read', async () => {
    await seedRegistrationEdition();
    const older = await clickSignedOut(0);
    const newer = await clickSignedOut(1);
    const camille = await signInRunner(app, 'camille');
    expect((await claim(camille, newer.requestId, newer.claimToken)).status).toBe(200);
    const { paymentReference } = await readMine(camille);
    const [newerClaim] = await getDatabase().select().from(editionParticipantClaimsTable);
    if (newerClaim === undefined) throw new Error('the claimed click holds no participant claim');
    const { accountId } = newerClaim;
    await openConnectionsForConcurrentRequests();

    const read = await runWhileWaitingOnHold(
      holdReadsOfTable('edition_settings'),
      async () => await getMyRegistration(accountId, REGISTRATION_EDITION, new Date()),
      async (transaction) => {
        const edition = await requireEditionWithin(transaction, REGISTRATION_EDITION);
        const olderClaim = {
          ...newerClaim,
          role: 'solo',
          shotgunRequestId: older.requestId,
        } as const;
        await didMoveParticipantClaim(edition, olderClaim, newer.requestId);
        await movePaymentReferenceWithin(edition, paymentReference, older.requestId);
        await updateShotgunRequest(edition, newer.requestId, {
          withdrawnAt: new Date(),
          paymentReference: null,
        });
        await updateShotgunRequest(edition, older.requestId, {
          accountId,
          claimDeadline: null,
          paymentReference,
        });
      },
    );

    expect(read).toMatchObject({ requestId: older.requestId, status: 'holding', paymentReference });
  });

  it('answers one signed-in click and refuses the other when an account whose place ended clicks twice at once', async () => {
    await seedRegistrationEdition();
    await clickSignedIn('camille', 0);
    const camille = await signInRunner(app, 'camille');
    await withdrawMine(camille);
    vi.setSystemTime(atOffset(MINUTE_MS));
    await openConnectionsForConcurrentRequests();
    const click = { editionSlug: REGISTRATION_EDITION, kind: 'solo' };
    const answers = await runWithWritesToTableHeld(
      'edition_participant_claims',
      2,
      async () =>
        await Promise.all([
          postJson(app, '/api/shotgun-requests', camille, click),
          postJson(app, '/api/shotgun-requests', camille, click),
        ]),
    );
    expect(answers.map((answer) => answer.status).toSorted((left, right) => left - right)).toEqual([
      201, 409,
    ]);
    const stored = await readStoredRows();
    expect(stored.requests).toHaveLength(1);
    expect(stored.references).toHaveLength(1);
    expect(await readMine(camille)).toMatchObject({
      requestId: stored.requests[0]?.id,
      status: 'holding',
    });
  });

  it.each([
    {
      ending: 'paid then refunded',
      endPlace: async (requestId: string, organiser: string) => {
        await postJson(app, `/api/admin/registrations/${requestId}/paid`, organiser);
        return 0;
      },
    },
    {
      ending: 'expired then refunded for a late transfer',
      endPlace: async () => {
        const pastDeadline = 73 * HOUR_MS;
        await sweepRegistrations(atOffset(pastDeadline));
        return pastDeadline;
      },
    },
  ])(
    'keeps a place $ending for its money history when the account clicks again',
    async ({ endPlace }) => {
      await seedRegistrationEdition();
      const click = await clickSignedOut(0);
      const camille = await signInRunner(app, 'camille');
      expect((await claim(camille, click.requestId, click.claimToken)).status).toBe(200);
      const endedAt = await endPlace(click.requestId, await organiserSessionCookie());
      vi.setSystemTime(atOffset(endedAt + MINUTE_MS));
      const refunded = await postJson(
        app,
        `/api/admin/registrations/${click.requestId}/refunded`,
        await organiserSessionCookie(),
      );
      expect(refunded.status).toBe(200);
      vi.setSystemTime(atOffset(endedAt + 2 * MINUTE_MS));
      const signedInAgain = await signInRunner(app, 'camille');
      const again = await postJson(app, '/api/shotgun-requests', signedInAgain, {
        editionSlug: REGISTRATION_EDITION,
        kind: 'solo',
      });
      expect(again.status).toBe(201);
      const mine = await readMine(signedInAgain);
      expect(mine.requestId).not.toBe(click.requestId);
      const kept = (await readStoredRows()).requests.find(
        (request) => request.id === click.requestId,
      );
      expect(kept?.refundedAt).toEqual(atOffset(endedAt + MINUTE_MS));
      expect((await readAdminRows()).map((row) => [row.requestId, row.status])).toContainEqual([
        click.requestId,
        'refunded',
      ]);
    },
  );

  it('refuses a runner who joins a relay team while the claim of its captain drops that team', async () => {
    await seedRegistrationEdition({ relaySeats: 1 });
    await postJson(app, '/api/shotgun-requests', await signInRunner(app, 'louis'), {
      editionSlug: REGISTRATION_EDITION,
      kind: 'relay',
      teamName: 'Les Rapides',
    });
    const relay = await clickSignedOut(1, { kind: 'relay', teamName: 'Les Ours' });
    const solo = await clickSignedOut(2);
    const ursula = await sessionCookieFor(testAccount('ursula'));
    expect((await claim(ursula, relay.requestId, relay.claimToken)).status).toBe(200);
    const teamCode = (await readMine(ursula)).paymentReference;
    const martin = await signInRunner(app, 'martin');
    await openConnectionsForConcurrentRequests();
    const [claimed, joined] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('teams'),
      async () => claim(ursula, solo.requestId, solo.claimToken),
      async () => postJson(app, `/api/teams/${teamCode}/members`, martin),
    );
    expect(claimed.status).toBe(200);
    expect(joined.status).toBe(404);
    expect(refusalSchema.parse(await joined.json()).error).toBe('team-not-found');
    const stored = await readStoredRows();
    expect(stored.teams.map((team) => team.name)).toEqual(['Les Rapides']);
    expect(stored.teamMembers.map((member) => member.accountId)).not.toContain(
      testAccount('martin').id,
    );
    const martinRegistration = await app.request(
      `/api/me/registration?editionSlug=${REGISTRATION_EDITION}`,
      { headers: { cookie: martin } },
    );
    expect(martinRegistration.status).toBe(200);
    expect(await martinRegistration.json()).toEqual({ registration: null });
  });

  it('keeps the relay team a runner joined before the claim of its captain drops it', async () => {
    await seedRegistrationEdition({ relaySeats: 1 });
    await postJson(app, '/api/shotgun-requests', await signInRunner(app, 'louis'), {
      editionSlug: REGISTRATION_EDITION,
      kind: 'relay',
      teamName: 'Les Rapides',
    });
    const relay = await clickSignedOut(1, { kind: 'relay', teamName: 'Les Ours' });
    const solo = await clickSignedOut(2);
    const ursula = await sessionCookieFor(testAccount('ursula'));
    expect((await claim(ursula, relay.requestId, relay.claimToken)).status).toBe(200);
    const teamCode = (await readMine(ursula)).paymentReference;
    const martin = await signInRunner(app, 'martin');
    await openConnectionsForConcurrentRequests();
    const [joined, claimed] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('team_members'),
      async () => postJson(app, `/api/teams/${teamCode}/members`, martin),
      async () => claim(ursula, solo.requestId, solo.claimToken),
    );
    expect(joined.status).toBe(201);
    expect(claimed.status).toBe(200);
    expect(await readMine(martin)).toMatchObject({
      requestId: relay.requestId,
      team: { name: 'Les Ours', code: teamCode },
    });
    const mine = await readMine(ursula);
    expect(mine).toMatchObject({ requestId: solo.requestId, team: null });
    expect(mine.paymentReference).not.toBe(teamCode);
  });

  it('keeps no team and no reference on a relay click an account drops for a held solo seat', async () => {
    await seedRegistrationEdition({ relaySeats: 1 });
    await postJson(app, '/api/shotgun-requests', await signInRunner(app, 'louis'), {
      editionSlug: REGISTRATION_EDITION,
      kind: 'relay',
      teamName: 'Les Rapides',
    });
    const relay = await clickSignedOut(1, { kind: 'relay', teamName: 'Les Ours' });
    const solo = await clickSignedOut(2);
    const ursula = await sessionCookieFor(testAccount('ursula'));
    expect((await claim(ursula, relay.requestId, relay.claimToken)).status).toBe(200);
    const relayReference = (await readMine(ursula)).paymentReference;
    expect((await claim(ursula, solo.requestId, solo.claimToken)).status).toBe(200);
    expect(await readMine(ursula)).toMatchObject({
      requestId: solo.requestId,
      status: 'holding',
      paymentReference: relayReference,
      team: null,
    });
    const stored = await readStoredRows();
    expect(stored.teams.map((team) => team.name)).toEqual(['Les Rapides']);
    expect(stored.requests.find((request) => request.id === relay.requestId)).toMatchObject({
      teamId: null,
      paymentReference: null,
    });
    expect(stored.references).toHaveLength(2);
  });

  it('never deletes a click claimed between the read and the delete of the sweep', async () => {
    await seedRegistrationEdition();
    const click = await clickSignedOut(0);
    const camille = await sessionCookieFor(testAccount('camille'));
    vi.setSystemTime(atOffset(10 * MINUTE_MS - 1));
    await openConnectionsForConcurrentRequests();
    const [sweeps, answer] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('shotgun_requests'),
      async () => sweepRegistrations(atOffset(10 * MINUTE_MS)),
      async () => claim(camille, click.requestId, click.claimToken),
    );
    expect(answer.status).toBe(200);
    expect(sweeps[0]?.lost).toEqual([]);
    expect(await readMine(camille)).toMatchObject({ requestId: click.requestId });
  });

  it('reads at most 10 clicks in one lookup', async () => {
    await seedRegistrationEdition();
    const clicks = Array.from({ length: 11 }, () => ({
      requestId: crypto.randomUUID(),
      claimToken: FORGED_TOKEN,
    }));
    expect(await lookUpClicks(clicks.slice(0, 10))).toEqual([]);
    const tooMany = await app.request('/api/shotgun-requests/lookup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ editionSlug: REGISTRATION_EDITION, clicks }),
    });
    expect(tooMany.status).toBe(400);
  });
});
