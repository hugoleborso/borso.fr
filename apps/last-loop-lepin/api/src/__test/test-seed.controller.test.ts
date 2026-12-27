import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { TEST_ORGANISER_EMAIL, truncateAllTables } from '../../../test/database-utils';
import { createApp } from '../app';
import { findEditionBySlug } from '../edition/edition.repository';
import { getEditionSettings, seedEditionSettings } from '../edition/edition-settings.service';
import { smoothedElevationGainMeters } from '../helpers/geo/geo.core';
import { getDatabase } from '../database/client';
import { listPassagesForEdition } from '../passage/passage.repository';
import { stationPassagesTable } from '../passage/passage.schema';
import { loopPunchClaimsTable } from '../punch/punch.schema';
import { listRunnersForEdition } from '../runner/runner.repository';
import { runnersTable } from '../runner/runner.schema';

const TEST_SEED_FLAG = 'ALLOW_TEST_SEED';

async function seed(fixture: string) {
  const app = createApp();
  return app.request(`/api/__test/seed?fixture=${encodeURIComponent(fixture)}`, {
    method: 'POST',
  });
}

async function signInAsTestAccount(email: string) {
  return createApp().request('/api/__test/sign-in', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ subject: 'google-sub-validator', email, displayName: 'Validator' }),
  });
}

// @FollowsBlueprint test-back-e2e
describe('__test/test-seed.controller', () => {
  const originalFlag = process.env[TEST_SEED_FLAG];

  beforeAll(() => {
    process.env[TEST_SEED_FLAG] = '1';
  });

  afterAll(() => {
    if (originalFlag === undefined) {
      delete process.env[TEST_SEED_FLAG];
    } else {
      process.env[TEST_SEED_FLAG] = originalFlag;
    }
  });

  beforeEach(async () => {
    await truncateAllTables();
  });

  it('returns 400 on an unknown fixture name', async () => {
    const response = await seed('totally-unknown');
    expect(response.status).toBe(400);
  });

  it('seeds the race-down-to-one-survivor fixture (edition + roster + alice punches)', async () => {
    const response = await seed('race-down-to-one-survivor');
    expect(response.status).toBe(200);
    const edition = await findEditionBySlug('lepin-2026');
    const elevations = edition?.gpx.trackJson.pointElevations ?? [];
    expect(elevations).toHaveLength(edition?.gpx.trackJson.points.length ?? -1);
    expect(smoothedElevationGainMeters(elevations)).toBe(edition?.gpx.elevationGainMeters);
    const runners = await listRunnersForEdition('lepin-2026');
    expect(runners.length).toBeGreaterThanOrEqual(3);
  });

  it('seeds the race-finished fixture (edition + runners + manual DNF)', async () => {
    const response = await seed('race-finished');
    expect(response.status).toBe(200);
    const edition = await findEditionBySlug('lepin-2026');
    expect(edition).not.toBeNull();
  });

  it('starts again from the runners, the passages and the editions of the fixture', async () => {
    await seed('registration-open');
    await seed('top-with-dnf-candidates');
    const [alice] = await listRunnersForEdition('lepin-2026');
    await getDatabase()
      .update(runnersTable)
      .set({ displayName: 'Renamed' })
      .where(eq(runnersTable.slug, alice?.slug ?? ''));
    await getDatabase().insert(stationPassagesTable).values({
      editionSlug: 'lepin-2026',
      runnerSlug: 'alice',
      loopIndex: 2,
      stationId: 'col',
      passedAt: new Date(),
      source: 'admin',
      recordedByAccountId: 'validator',
      createdAt: new Date(),
    });

    expect((await seed('top-with-dnf-candidates')).status).toBe(200);

    const names = (await listRunnersForEdition('lepin-2026')).map((runner) => runner.displayName);
    expect(names.toSorted()).toEqual(['Alice', 'Bob', 'Carla', 'Dan']);
    expect(await listPassagesForEdition('lepin-2026')).toEqual([]);
    expect(await findEditionBySlug('lepin-2027')).toBeNull();
  });

  it('finishes the live race edition when registration-open is seeded, so the 2027 edition becomes current', async () => {
    expect((await seed('race-down-to-one-survivor')).status).toBe(200);
    expect((await findEditionBySlug('lepin-2026'))?.status).toBe('live');

    expect((await seed('registration-open')).status).toBe(200);

    expect((await findEditionBySlug('lepin-2026'))?.status).toBe('finished');
    const current = await createApp().request('/api/editions/current');
    expect(await current.json()).toMatchObject({ edition: { slug: 'lepin-2027' } });
  });

  it('starts registration-open again from the settings and the punches of the fixture', async () => {
    await seed('registration-open');
    const fresh = await getEditionSettings('lepin-2027');
    await seedEditionSettings(
      { ...fresh, organiserEmails: ['late@example.fr'], weroHandle: '06 00 00 00 00' },
      new Date(),
    );
    await getDatabase().insert(loopPunchClaimsTable).values({
      editionSlug: 'lepin-2027',
      runnerSlug: 'alice',
      loopIndex: 1,
      punchId: '00000000-0000-4000-8000-000000000001',
    });

    expect((await seed('registration-open')).status).toBe(200);

    expect({ ...(await getEditionSettings('lepin-2027')), updatedAt: null }).toEqual({
      ...fresh,
      shotgunOpensAt: expect.any(Date),
      updatedAt: null,
    });
    expect(await getDatabase().select().from(loopPunchClaimsTable)).toEqual([]);
  });

  it('seeds registration-open on an empty database', async () => {
    expect((await seed('registration-open')).status).toBe(200);
    expect(await findEditionBySlug('lepin-2026')).toBeNull();
  });

  it('signs a validator in without Google and answers the account behind the cookie', async () => {
    process.env.ORGANISER_BOOTSTRAP_EMAILS = TEST_ORGANISER_EMAIL;
    const signIn = await signInAsTestAccount(TEST_ORGANISER_EMAIL);
    expect(signIn.status).toBe(200);
    const cookie = signIn.headers.get('set-cookie')?.split(';')[0] ?? '';
    expect(cookie).toMatch(/^lastloop_session=/);
    const signedInAnswer = await createApp().request('/api/auth/me', { headers: { cookie } });
    expect(await signedInAnswer.json()).toMatchObject({
      account: { email: TEST_ORGANISER_EMAIL, isOrganiser: true },
    });
  });

  it('answers 400 on a test sign-in without a valid email', async () => {
    expect((await signInAsTestAccount('not-an-email')).status).toBe(400);
  });
});
