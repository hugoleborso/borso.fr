import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  organiserSessionCookie,
  runnerSessionCookie,
  runSecondWhileFirstWaitsOnHold,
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

  it.each([
    {
      list: 'stations',
      build: (index: number) => ({ id: `s${index}`, name: `Col ${index}`, distanceMeters: index }),
    },
    { list: 'organiserEmails', build: (index: number) => `orga-${index}@example.fr` },
  ])('takes 30 $list and refuses the 31st, keeping the 30', async ({ list, build }) => {
    const cookie = await organiserSessionCookie();
    const thirty = Array.from({ length: 30 }, (_unused, index) => build(index));
    expect((await putSettings(cookie, 'lepin-2027', { [list]: thirty })).status).toBe(200);
    const refused = await putSettings(cookie, 'lepin-2027', { [list]: [...thirty, build(30)] });
    expect(refused.status).toBe(400);
    const read = await app.request('/api/admin/editions/lepin-2027/settings', {
      headers: { cookie },
    });
    expect(await read.json()).toMatchObject({ settings: { [list]: thirty } });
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

  async function changeSettings(cookie: string, change: Record<string, unknown>) {
    const answer = await app.request('/api/admin/editions/lepin-2027/settings', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify(change),
    });
    return { status: answer.status, body: await answer.json() };
  }

  const PRICE_CHANGE = { priceCents: 5_000 };
  const STATIONS_CHANGE = { stations: [{ id: 'lac', name: 'Lac', distanceMeters: 900 }] };

  it.each([
    ['price arrives first', PRICE_CHANGE, STATIONS_CHANGE],
    ['stations arrive first', STATIONS_CHANGE, PRICE_CHANGE],
  ])(
    'keeps the price of one organiser and the stations of another when the %s',
    async (_name, first, second) => {
      const cookie = await organiserSessionCookie();
      await putSettings(cookie);

      const answers = await runSecondWhileFirstWaitsOnHold(
        async (transaction) =>
          await transaction.execute(
            "SELECT slug FROM editions WHERE slug = 'lepin-2027' FOR UPDATE",
          ),
        async () => await changeSettings(cookie, first),
        async () => await changeSettings(cookie, second),
      );

      expect(answers.map(({ status }) => status)).toEqual([200, 200]);
      const read = await app.request('/api/admin/editions/lepin-2027/settings', {
        headers: { cookie },
      });
      expect(await read.json()).toMatchObject({
        settings: { ...PRICE_CHANGE, ...STATIONS_CHANGE, soloSeats: 50, relaySeats: 5 },
      });
    },
  );

  const LAKE = { id: 'lac', name: 'Lac', distanceMeters: 900 };

  it.each([
    ['opening', 'shotgunOpensAt', '2027-02-01T11:00:00.000Z', null],
    ['number of seats', 'soloSeats', 60, 70],
    ['price', 'priceCents', 5_000, 6_000],
    ['relay price', 'relayPriceCents', 9_000, 11_000],
    ['text', 'whatsappUrl', 'https://chat.whatsapp.com/A', 'https://chat.whatsapp.com/B'],
    ['list of stations', 'stations', [LAKE], [{ ...LAKE, name: 'Plage' }]],
    ['list of organisers', 'organiserEmails', ['a@example.fr'], ['b@example.fr']],
  ])(
    'refuses the second of two changes of one %s, and takes it once its author saw the first',
    async (_name, field, first, second) => {
      const cookie = await organiserSessionCookie();
      const answerSchema = z.object({ settings: z.looseObject({}) });
      const opened = answerSchema.parse(await (await putSettings(cookie)).json()).settings;
      const seen = { [field]: opened[field] };

      expect((await changeSettings(cookie, { [field]: first, seen })).status).toBe(200);
      expect(await changeSettings(cookie, { [field]: second, seen })).toEqual({
        status: 409,
        body: { error: 'change-conflict', fields: [field] },
      });
      const read = await app.request('/api/admin/editions/lepin-2027/settings', {
        headers: { cookie },
      });
      expect(await read.json()).toMatchObject({ settings: { [field]: first } });

      expect((await changeSettings(cookie, { [field]: first, seen })).status).toBe(200);
      const saw = { [field]: first };
      expect((await changeSettings(cookie, { [field]: second, seen: saw })).status).toBe(200);
    },
  );

  it('takes a relay price seen as the bib price while none was set', async () => {
    const cookie = await organiserSessionCookie();
    await putSettings(cookie, 'lepin-2027', { relayPriceCents: null });
    await changeSettings(cookie, { ...PRICE_CHANGE, seen: { priceCents: 4_000 } });
    const relay = { relayPriceCents: 10_000, seen: { relayPriceCents: 4_000 } };
    expect((await changeSettings(cookie, relay)).status).toBe(200);
  });

  const UNPRICED = { priceCents: null, relayPriceCents: null };
  const RELAY_PRICE_SEEN = { seen: { relayPriceCents: 9_000 } };

  it.each([
    [
      'two organisers both empty the relay price',
      { relayPriceCents: 9_000 },
      { relayPriceCents: null, ...RELAY_PRICE_SEEN },
      { relayPriceCents: null, ...RELAY_PRICE_SEEN },
      { priceCents: 4_000, relayPriceCents: null },
    ],
    [
      'one organiser sets the first bib price, and another the first relay price',
      UNPRICED,
      { priceCents: 5_000, seen: { priceCents: null } },
      { relayPriceCents: 10_000, seen: { relayPriceCents: null } },
      { priceCents: 5_000, relayPriceCents: 10_000 },
    ],
    [
      'one organiser sets the first relay price, and another the first bib price',
      UNPRICED,
      { relayPriceCents: 10_000, seen: { relayPriceCents: null } },
      { priceCents: 5_000, seen: { priceCents: null } },
      { priceCents: 5_000, relayPriceCents: 10_000 },
    ],
  ])('accepts both changes when %s', async (_name, opened, first, second, stored) => {
    const cookie = await organiserSessionCookie();
    await putSettings(cookie, 'lepin-2027', opened);
    expect((await changeSettings(cookie, first)).status).toBe(200);
    expect(await changeSettings(cookie, second)).toMatchObject({
      status: 200,
      body: { settings: stored },
    });
  });

  it('keeps what a relay team pays when only the bib price changes', async () => {
    const cookie = await organiserSessionCookie();
    await putSettings(cookie, 'lepin-2027', { relayPriceCents: null });
    const { body } = await changeSettings(cookie, PRICE_CHANGE);
    expect(body).toMatchObject({ settings: { priceCents: 5_000, relayPriceCents: 4_000 } });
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
