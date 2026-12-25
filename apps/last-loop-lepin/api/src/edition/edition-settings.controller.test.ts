import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  organiserSessionCookie,
  runnerSessionCookie,
  truncateAllTables,
} from '../../../test/database-utils';
import { makeEdition } from '../../../test/fixtures';
import { createApp } from '../app';
import { didInsertEdition } from './edition.repository';

const SETTINGS_INPUT = {
  organiserEmails: ['Camille@Example.fr', 'camille@example.fr'],
  shotgunOpensAt: '2027-01-17T12:00:00+01:00',
  soloSeats: 50,
  relaySeats: 5,
  relayTeamSize: 4,
  priceCents: 4_000,
  relayPriceCents: 10_000,
  payeeIban: 'FR76 3000 6000 0112 3456 7890 189',
  weroHandle: '+33 6 12 34 56 78',
  whatsappUrl: 'https://chat.whatsapp.com/ABCDEF',
  requiresLicenceOrPps: true,
  stations: [{ id: 'col', name: 'Col', distanceMeters: 2_100 }],
};

const settingsSchema = z.object({
  settings: z.object({
    organiserEmails: z.array(z.string()),
    shotgunOpensAt: z.string().nullable(),
    relayPriceCents: z.number().nullable(),
    payeeIban: z.string().nullable(),
    updatedByAccountId: z.string().nullable(),
  }),
});

// @FollowsBlueprint test-back-e2e
describe('edition settings controller', () => {
  const app = createApp();

  beforeEach(async () => {
    await truncateAllTables();
    await didInsertEdition(makeEdition({ slug: 'lepin-2027', status: 'setup' }));
  });

  async function putSettings(cookie: string, slug = 'lepin-2027', change = {}) {
    return app.request(`/api/admin/editions/${slug}/settings`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ ...SETTINGS_INPUT, ...change }),
    });
  }

  it('lets an organiser set the price, quotas, payee details, stations and organisers', async () => {
    const cookie = await organiserSessionCookie();
    const answer = await putSettings(cookie);
    expect(answer.status).toBe(200);
    const read = await app.request('/api/admin/editions/lepin-2027/settings', {
      headers: { cookie },
    });
    expect(settingsSchema.parse(await read.json()).settings).toEqual({
      organiserEmails: ['camille@example.fr'],
      shotgunOpensAt: '2027-01-17T11:00:00.000Z',
      relayPriceCents: 10_000,
      payeeIban: 'FR76 3000 6000 0112 3456 7890 189',
      updatedByAccountId: 'google-sub-test-organiser',
    });
  });

  it('answers 400, never 500, for an opening Postgres cannot hold', async () => {
    const cookie = await organiserSessionCookie();
    const answer = await putSettings(cookie, 'lepin-2027', {
      shotgunOpensAt: '0000-05-15T05:00:00Z',
    });
    expect(answer.status).toBe(400);
  });

  it('answers the default settings of an edition no organiser configured yet', async () => {
    const read = await app.request('/api/admin/editions/lepin-2027/settings', {
      headers: { cookie: await organiserSessionCookie() },
    });
    expect(settingsSchema.parse(await read.json()).settings.shotgunOpensAt).toBeNull();
  });

  it('keeps the settings away from a runner and from an unknown edition', async () => {
    expect((await putSettings(await runnerSessionCookie())).status).toBe(403);
    expect((await putSettings(await organiserSessionCookie(), 'nowhere-2027')).status).toBe(404);
    const read = await app.request('/api/admin/editions/nowhere-2027/settings', {
      headers: { cookie: await organiserSessionCookie() },
    });
    expect(read.status).toBe(404);
  });

  it('shows the public the opening, quotas and stations, but not the IBAN, the Wero number or the group link', async () => {
    await putSettings(await organiserSessionCookie());
    const answer = await app.request('/api/editions/lepin-2027/registration');
    expect(answer.status).toBe(200);
    const body = JSON.stringify(await answer.json());
    expect(body).toContain('"relayTeamSize":4');
    expect(body).toContain('"relayPriceCents":10000');
    expect(body).toContain('"col"');
    expect(body).not.toMatch(/FR76|\+33|whatsapp|example\.fr/);
    expect((await app.request('/api/editions/nowhere-2027/registration')).status).toBe(404);
  });
});
