import { sql } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  openConnectionsForConcurrentRequests,
  organiserSessionCookie,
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
import { createApp } from '../app';
import { getDatabase } from '../database/client';

const failures = vi.hoisted(() => ({ reportTaggedFailure: vi.fn() }));
vi.mock(import('../helpers/observability/error-reporting.adapter'), async (importOriginal) => ({
  ...(await importOriginal()),
  reportTaggedFailure: failures.reportTaggedFailure,
}));

const ABORT_EVERY_CLICK = sql.raw(`
  CREATE OR REPLACE FUNCTION abort_every_click() RETURNS trigger AS $$
  BEGIN
    RAISE EXCEPTION 'change conflicts with another transaction (OC000)' USING ERRCODE = '40001';
  END
  $$ LANGUAGE plpgsql
`);

const registrationSchema = z.object({
  registration: z.object({
    requestId: z.string(),
    status: z.string(),
    rank: z.number().nullable(),
    deadline: z.string().nullable(),
    paymentReference: z.string(),
    paymentStatus: z.string(),
    paymentInstructions: z
      .object({ amountCents: z.number(), iban: z.string(), reference: z.string() })
      .nullable(),
    team: z
      .object({
        code: z.string(),
        completeness: z.object({
          memberCount: z.number(),
          signedCount: z.number(),
          size: z.number(),
        }),
      })
      .nullable(),
    waiver: z.object({ currentVersion: z.string(), acceptedVersion: z.string().nullable() }),
  }),
});

const adminRowsSchema = z.object({ registrations: z.array(z.object({ requestId: z.string() })) });
const refusalSchema = z.object({ error: z.string(), opensAt: z.string().nullable() });
const teamSchema = z.object({
  team: z.object({
    name: z.string(),
    completeness: z.object({ memberCount: z.number(), signedCount: z.number(), size: z.number() }),
  }),
});
const waiverSchema = z.object({
  waiver: z.object({ version: z.string(), text: z.string(), sha256: z.string() }),
});

const AFTER_OPENING = new Date(SHOTGUN_OPENS_AT.getTime() + 1_000);

// @FollowsBlueprint test-back-e2e
describe('registration controller', () => {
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
    await seedRegistrationEdition();
  });

  afterEach(() => {
    failures.reportTaggedFailure.mockClear();
  });

  async function click(cookie: string, body: Record<string, unknown> = { kind: 'solo' }) {
    return postJson(app, '/api/shotgun-requests', cookie, {
      editionSlug: REGISTRATION_EDITION,
      ...body,
    });
  }

  it('asks for a signed-in account before a click', async () => {
    const answer = await app.request('/api/shotgun-requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ editionSlug: REGISTRATION_EDITION, kind: 'solo' }),
    });
    expect(answer.status).toBe(401);
  });

  it('refuses a click before the opening and says when it opens', async () => {
    vi.setSystemTime(new Date(SHOTGUN_OPENS_AT.getTime() - 1_000));
    const answer = await click(await signInRunner(app, 'camille'));
    expect(answer.status).toBe(409);
    expect(refusalSchema.parse(await answer.json())).toEqual({
      error: 'shotgun-not-open',
      opensAt: SHOTGUN_OPENS_AT.toISOString(),
    });
  });

  it('tags a refused click and a click whose commit keeps conflicting for the shotgun alert', async () => {
    vi.setSystemTime(new Date(SHOTGUN_OPENS_AT.getTime() - 1_000));
    const camille = await signInRunner(app, 'camille');
    await click(camille);
    vi.setSystemTime(AFTER_OPENING);
    await getDatabase().execute(ABORT_EVERY_CLICK);
    await getDatabase().execute(
      sql.raw(
        'CREATE TRIGGER abort_every_click BEFORE INSERT ON shotgun_requests FOR EACH ROW EXECUTE FUNCTION abort_every_click()',
      ),
    );
    try {
      expect((await click(camille)).status).toBe(500);
    } finally {
      await getDatabase().execute(
        sql.raw('DROP TRIGGER IF EXISTS abort_every_click ON shotgun_requests'),
      );
      await getDatabase().execute(sql.raw('DROP FUNCTION IF EXISTS abort_every_click()'));
    }
    expect(failures.reportTaggedFailure.mock.calls).toEqual([
      [{ name: 'ShotgunRequestRefused', tags: { shotgun: 'shotgun-not-open' } }],
      [{ name: 'ShotgunCommitConflict', tags: { shotgun: 'commit-conflict' } }],
    ]);
  });

  it('refuses a click with licence-required when the switch is on and the number is empty', async () => {
    await truncateAllTables();
    await seedRegistrationEdition({ requiresLicenceOrPps: true });
    const answer = await click(await signInRunner(app, 'camille'));
    expect(answer.status).toBe(422);
    expect(refusalSchema.parse(await answer.json()).error).toBe('licence-required');
  });

  it('refuses a click from a runner who has not filled in the profile', async () => {
    const answer = await click(await sessionCookieFor(testAccount('camille')));
    expect(answer.status).toBe(422);
    expect(refusalSchema.parse(await answer.json()).error).toBe('profile-incomplete');
  });

  it('gives a winner a seat at once, with the transfer details and the 72 hours from the click', async () => {
    const answer = await click(await signInRunner(app, 'camille'));
    expect(answer.status).toBe(201);
    const { registration } = registrationSchema.parse(await answer.json());
    expect(registration).toMatchObject({
      status: 'holding',
      rank: 1,
      deadline: new Date(AFTER_OPENING.getTime() + 72 * 3_600_000).toISOString(),
      paymentInstructions: {
        amountCents: 4_000,
        iban: 'FR76 3000 6000 0112 3456 7890 189',
        reference: registration.paymentReference,
      },
    });
    expect(registration.paymentReference).toMatch(/^3L-[A-HJ-NP-Z2-9]{4}$/);
  });

  it('shows the public one seat fewer for each bib held, and none once the seats are gone', async () => {
    const seatsLeftSchema = z.object({
      registration: z.object({ soloSeatsLeft: z.number(), relaySeatsLeft: z.number() }),
    });
    async function readSeatsLeft() {
      const answer = await app.request(`/api/editions/${REGISTRATION_EDITION}/registration`);
      return seatsLeftSchema.parse(await answer.json()).registration;
    }
    expect(await readSeatsLeft()).toEqual({ soloSeatsLeft: 2, relaySeatsLeft: 1 });
    await click(await signInRunner(app, 'camille'));
    expect(await readSeatsLeft()).toEqual({ soloSeatsLeft: 1, relaySeatsLeft: 1 });
    vi.setSystemTime(new Date(AFTER_OPENING.getTime() + 1));
    await click(await signInRunner(app, 'louis'));
    vi.setSystemTime(new Date(AFTER_OPENING.getTime() + 2));
    await click(await signInRunner(app, 'lou'));
    expect(await readSeatsLeft()).toEqual({ soloSeatsLeft: 0, relaySeatsLeft: 1 });
  });

  it('puts the third click on the waitlist of two seats, and refuses a second click by one person', async () => {
    const camille = await signInRunner(app, 'camille');
    await click(camille);
    vi.setSystemTime(new Date(AFTER_OPENING.getTime() + 1));
    await click(await signInRunner(app, 'louis'));
    vi.setSystemTime(new Date(AFTER_OPENING.getTime() + 2));
    const third = registrationSchema.parse(
      await (await click(await signInRunner(app, 'zoe'))).json(),
    );
    expect(third.registration).toMatchObject({
      status: 'waitlisted',
      rank: 3,
      paymentInstructions: null,
    });

    const again = await click(camille);
    expect(again.status).toBe(409);
    expect(refusalSchema.parse(await again.json()).error).toBe('already-registered');
  });

  it('refuses the second of two clicks one person sends at once', async () => {
    const camille = await signInRunner(app, 'camille');
    await openConnectionsForConcurrentRequests();
    const answers = await runWithWritesToTableHeld(
      'edition_participant_claims',
      2,
      async () => await Promise.all([click(camille), click(camille)]),
    );
    expect(answers.map((answer) => answer.status).toSorted((left, right) => left - right)).toEqual([
      201, 409,
    ]);
    const rows = await app.request(`/api/admin/registrations?editionSlug=${REGISTRATION_EDITION}`, {
      headers: { cookie: await organiserSessionCookie() },
    });
    expect(adminRowsSchema.parse(await rows.json()).registrations).toHaveLength(1);
  });

  it('gives back the profile a runner saved, so the form opens filled in', async () => {
    const answer = await app.request('/api/me/profile', {
      headers: { cookie: await signInRunner(app, 'camille') },
    });
    expect(answer.status).toBe(200);
    expect(await answer.json()).toMatchObject({ profile: COMPLETE_PROFILE });
  });

  it('asks for a signed-in account before reading a profile', async () => {
    expect((await app.request('/api/me/profile')).status).toBe(401);
  });

  it('answers a runner with no registration with null', async () => {
    const answer = await app.request(`/api/me/registration?editionSlug=${REGISTRATION_EDITION}`, {
      headers: { cookie: await signInRunner(app, 'camille') },
    });
    expect(await answer.json()).toEqual({ registration: null });
  });

  it('records that the transfer was sent, then a withdrawal', async () => {
    const camille = await signInRunner(app, 'camille');
    await click(camille);
    const declared = await postJson(app, '/api/me/registration/transfer-declared', camille, {
      editionSlug: REGISTRATION_EDITION,
    });
    expect(registrationSchema.parse(await declared.json()).registration.paymentStatus).toBe(
      'declared',
    );
    const withdrawn = await postJson(app, '/api/me/registration/withdraw', camille, {
      editionSlug: REGISTRATION_EDITION,
    });
    expect(registrationSchema.parse(await withdrawn.json()).registration.status).toBe('withdrawn');
  });

  it('serves the waiver text with its hash, and keeps the version a runner accepted', async () => {
    const served = waiverSchema.parse(await (await app.request('/api/waiver/current')).json());
    expect(served.waiver.sha256).toMatch(/^[0-9a-f]{64}$/);

    const camille = await signInRunner(app, 'camille');
    const early = await postJson(app, '/api/me/waiver', camille, {
      editionSlug: REGISTRATION_EDITION,
      textVersion: served.waiver.version,
    });
    expect(early.status).toBe(404);

    await click(camille);
    const unknown = await postJson(app, '/api/me/waiver', camille, {
      editionSlug: REGISTRATION_EDITION,
      textVersion: '1999-01',
    });
    expect(unknown.status).toBe(422);
    const accepted = await postJson(app, '/api/me/waiver', camille, {
      editionSlug: REGISTRATION_EDITION,
      textVersion: served.waiver.version,
    });
    expect(accepted.status).toBe(200);
    const mine = await app.request(`/api/me/registration?editionSlug=${REGISTRATION_EDITION}`, {
      headers: { cookie: camille },
    });
    expect(registrationSchema.parse(await mine.json()).registration.waiver.acceptedVersion).toBe(
      served.waiver.version,
    );
  });

  it('lets members join a relay through its code, and refuses a 5th join on a team of 4', async () => {
    const captain = await signInRunner(app, 'camille');
    const created = registrationSchema.parse(
      await (await click(captain, { kind: 'relay', teamName: 'Les Lents' })).json(),
    );
    const code = created.registration.team?.code ?? '';
    expect(code).toBe(created.registration.paymentReference);
    expect(created.registration.paymentInstructions?.amountCents).toBe(10_000);

    await openConnectionsForConcurrentRequests();
    const joiners = await Promise.all(
      ['louis', 'zoe', 'ines', 'yann'].map(async (name) => signInRunner(app, name)),
    );
    const joins = await Promise.all(
      joiners.map(async (cookie) =>
        postJson(app, `/api/teams/${code.toLowerCase()}/members`, cookie),
      ),
    );
    expect(joins.map((answer) => answer.status).toSorted((left, right) => left - right)).toEqual([
      201, 201, 201, 409,
    ]);

    const team = await app.request(`/api/teams/${code}`, { headers: { cookie: captain } });
    expect(teamSchema.parse(await team.json()).team.completeness).toEqual({
      memberCount: 4,
      signedCount: 0,
      size: 4,
    });
  });

  it('refuses an unknown team code and a solo reference used as a team code', async () => {
    const camille = await signInRunner(app, 'camille');
    const solo = registrationSchema.parse(await (await click(camille)).json());
    const louis = await signInRunner(app, 'louis');
    expect((await app.request('/api/teams/3L-ZZZZ', { headers: { cookie: louis } })).status).toBe(
      404,
    );
    const soloAsTeam = await postJson(
      app,
      `/api/teams/${solo.registration.paymentReference}/members`,
      louis,
    );
    expect(soloAsTeam.status).toBe(404);
  });
});
