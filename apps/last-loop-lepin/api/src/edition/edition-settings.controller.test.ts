import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  holdWritesToTable,
  openConnectionsForConcurrentRequests,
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

const UNSET = {
  ...SETTINGS_INPUT,
  organiserEmails: [],
  shotgunOpensAt: null,
  relaySeats: 0,
  priceCents: null,
  relayPriceCents: null,
  payeeIban: null,
  weroHandle: null,
  whatsappUrl: null,
  requiresLicenceOrPps: false,
  stations: [],
};
const COL = { id: 'col', name: 'Col', distanceMeters: 2_100 };
const LAC = { id: 'lac', name: 'Lac', distanceMeters: 900 };

const settingsSchema = z.object({
  settings: z.object({
    organiserEmails: z.array(z.string()),
    shotgunOpensAt: z.string().nullable(),
    relayPriceCents: z.number().nullable(),
    payeeIban: z.string().nullable(),
    updatedByAccountId: z.string().nullable(),
  }),
});

const settingsAnswerSchema = z.object({ settings: z.unknown() });

// @FollowsBlueprint test-back-e2e
describe('edition settings controller', () => {
  const app = createApp();

  beforeEach(async () => {
    await truncateAllTables();
    await didInsertEdition(makeEdition({ slug: 'lepin-2027', status: 'setup' }));
  });

  async function putSettings(
    cookie: string,
    slug = 'lepin-2027',
    change = {},
    seen: object = UNSET,
  ) {
    return app.request(`/api/admin/editions/${slug}/settings`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ ...SETTINGS_INPUT, ...change, seen }),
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

  async function readSettings(cookie: string): Promise<unknown> {
    const read = await app.request('/api/admin/editions/lepin-2027/settings', {
      headers: { cookie },
    });
    return settingsAnswerSchema.parse(await read.json()).settings;
  }

  const PRICED = { priceCents: 4_000 };
  const SEATED = { relaySeats: 6 };
  const WITH_COL = { stations: [COL], organiserEmails: ['a@example.fr'] };
  const WITH_LAC = { stations: [LAC], organiserEmails: ['b@example.fr'] };
  const WITH_BOTH = {
    stations: [LAC, COL],
    organiserEmails: expect.toSatisfy(
      (emails: string[]) => emails.toSorted().join() === 'a@example.fr,b@example.fr',
    ),
  };

  it.each([
    ['a price, then a seat count', PRICED, SEATED, { ...PRICED, ...SEATED }],
    ['a seat count, then a price', SEATED, PRICED, { ...PRICED, ...SEATED }],
    ['one station and organiser, then another', WITH_COL, WITH_LAC, WITH_BOTH],
    ['another station and organiser, then the one', WITH_LAC, WITH_COL, WITH_BOTH],
  ])(
    'keeps both first saves of two organisers who set different parts at once: %s',
    async (_what, first, second, both) => {
      const cookie = await organiserSessionCookie();
      await openConnectionsForConcurrentRequests();

      const answers = await runSecondWhileFirstWaitsOnHold(
        holdWritesToTable('edition_settings'),
        async () => await putSettings(cookie, 'lepin-2027', { ...UNSET, ...first }),
        async () => await putSettings(cookie, 'lepin-2027', { ...UNSET, ...second }),
      );

      expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
      expect(await readSettings(cookie)).toMatchObject(both);
    },
  );

  it.each([
    [
      'solo seats',
      { soloSeats: 60 },
      { soloSeats: 70 },
      [{ part: 'soloSeats', stationName: null }],
      '"soloSeats"',
    ],
    [
      'station',
      { stations: [{ ...COL, distanceMeters: 2_200 }] },
      { stations: [{ ...COL, distanceMeters: 2_300 }] },
      [{ part: 'stations', stationName: 'Col' }],
      '"Col"',
    ],
    [
      'setting and one station',
      { soloSeats: 60, stations: [{ ...COL, distanceMeters: 2_200 }] },
      { soloSeats: 70, stations: [{ ...COL, distanceMeters: 2_300 }] },
      [
        { part: 'soloSeats', stationName: null },
        { part: 'stations', stationName: 'Col' },
      ],
      '"soloSeats, Col"',
    ],
  ])(
    'refuses the later of two changes to one %s with each name and the saved settings, and takes it once seen',
    async (_what, first, second, changed, logged) => {
      const cookie = await organiserSessionCookie();
      const seen = { ...UNSET, stations: [COL] };
      await putSettings(cookie, 'lepin-2027', seen);
      await putSettings(cookie, 'lepin-2027', { ...seen, ...first }, seen);
      const saved = await readSettings(cookie);

      const wanted = { ...seen, ...second, weroHandle: 'later' };
      const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
      const refusal = await putSettings(cookie, 'lepin-2027', wanted, seen);
      const event = write.mock.calls.map(([line]) => String(line)).join('');
      write.mockRestore();

      expect(refusal.status).toBe(409);
      expect(await refusal.json()).toEqual({
        error: 'edition-part-changed',
        changed,
        current: saved,
      });
      expect(event).toContain('"refusal.reason":"edition-part-changed"');
      expect(event).toContain(`"edition.conflicting_parts":${logged}`);
      expect(await readSettings(cookie)).toEqual(saved);

      const again = await putSettings(cookie, 'lepin-2027', wanted, { ...seen, ...first });
      expect(again.status).toBe(200);
      expect(await readSettings(cookie)).toMatchObject({ ...second, weroHandle: 'later' });
    },
  );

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
