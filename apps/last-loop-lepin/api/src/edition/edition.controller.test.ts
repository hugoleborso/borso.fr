import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { organiserSessionCookie, truncateAllTables } from '../../../test/database-utils';
import { createApp } from '../app';
import { getAllEditions, transitionEditionStatus } from './edition.service';

const editionEnvelopeSchema = z.object({
  edition: z.object({
    slug: z.string(),
    displayName: z.string(),
    status: z.enum(['setup', 'live', 'finished']),
    gpx: z.object({
      distanceMeters: z.number(),
      elevationGainMeters: z.number(),
      startLatLng: z.object({ lat: z.number(), lng: z.number() }),
    }),
  }),
});

const deletionSchema = z.object({
  slug: z.string(),
  deleted: z.literal(true),
  edition: editionEnvelopeSchema.shape.edition.nullable(),
});

const errorEnvelopeSchema = z.object({ error: z.string() });

const reasonEnvelopeSchema = z.object({ error: z.string(), reason: z.string() });

const MINIMAL_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="test"><trk><trkseg>
  <trkpt lat="45.550" lon="5.780"><ele>400.0</ele></trkpt>
  <trkpt lat="45.555" lon="5.785"><ele>450.0</ele></trkpt>
  <trkpt lat="45.560" lon="5.790"><ele>500.0</ele></trkpt>
</trkseg></trk></gpx>`;

async function adminCookie(): Promise<string> {
  return organiserSessionCookie();
}

// @FollowsBlueprint test-back-e2e
describe('admin edition controller', () => {
  const app = createApp();

  beforeEach(async () => {
    await truncateAllTables();
  });

  async function postEdition(
    input: {
      slug: string;
      displayName: string;
      startsAt: string;
      endsAt: string;
      gpxXml: string;
    },
    cookie: string,
  ) {
    return app.request('/api/admin/editions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify(input),
    });
  }

  it('creates an edition with parsed GPX and computed sunrise/sunset', async () => {
    const cookie = await adminCookie();
    const response = await postEdition(
      {
        slug: 'lepin-2027',
        displayName: 'Last Loop Lépin 2027',
        startsAt: '2027-09-18T06:00:00+02:00',
        endsAt: '2027-09-18T22:00:00+02:00',
        gpxXml: MINIMAL_GPX,
      },
      cookie,
    );
    expect(response.status).toBe(201);
    const body = editionEnvelopeSchema.parse(await response.json());
    expect(body.edition.slug).toBe('lepin-2027');
    expect(body.edition.gpx.distanceMeters).toBeGreaterThan(0);
    expect(body.edition.gpx.startLatLng).toEqual({ lat: 45.55, lng: 5.78 });
    expect(body.edition.status).toBe('setup');
  });

  it('returns 409 when the slug already exists', async () => {
    const cookie = await adminCookie();
    const input = {
      slug: 'lepin-2028',
      displayName: 'Last Loop Lépin 2028',
      startsAt: '2028-09-16T06:00:00+02:00',
      endsAt: '2028-09-16T22:00:00+02:00',
      gpxXml: MINIMAL_GPX,
    };
    const first = await postEdition(input, cookie);
    expect(first.status).toBe(201);
    const second = await postEdition(input, cookie);
    expect(second.status).toBe(409);
  });

  it('returns 400 when the GPX is unparseable', async () => {
    const cookie = await adminCookie();
    const response = await postEdition(
      {
        slug: 'lepin-2029',
        displayName: 'broken',
        startsAt: '2029-09-15T06:00:00+02:00',
        endsAt: '2029-09-15T22:00:00+02:00',
        gpxXml: '<html><body>not a gpx</body></html>',
      },
      cookie,
    );
    expect(response.status).toBe(400);
    const body = errorEnvelopeSchema.parse(await response.json());
    expect(body.error).toMatch(/gpx/i);
  });

  it('returns 400 when the sun neither rises nor sets on race day at the start of the track', async () => {
    const cookie = await adminCookie();
    const arcticGpx = `<?xml version="1.0"?><gpx><trk><trkseg>
  <trkpt lat="78.22" lon="15.65"><ele>10</ele></trkpt>
  <trkpt lat="78.225" lon="15.655"><ele>12</ele></trkpt>
</trkseg></trk></gpx>`;
    const response = await postEdition(
      {
        slug: 'svalbard-2027',
        displayName: 'midnight sun',
        startsAt: '2027-06-21T06:00:00+02:00',
        endsAt: '2027-06-21T22:00:00+02:00',
        gpxXml: arcticGpx,
      },
      cookie,
    );
    expect(response.status).toBe(400);
    const body = errorEnvelopeSchema.parse(await response.json());
    expect(body.error).toBe('sun-calculation-failed');
  });

  it('answers 400 ends-before-start, never 500, when an edition would end before it starts', async () => {
    const cookie = await adminCookie();
    const inverted = {
      startsAt: '2027-05-15T05:00:00+02:00',
      endsAt: '2026-12-15T22:00:00+01:00',
    };
    const created = await postEdition(
      { slug: 'lepin-2027', displayName: 'inverted', ...inverted, gpxXml: MINIMAL_GPX },
      cookie,
    );
    expect(created.status).toBe(400);
    expect(reasonEnvelopeSchema.parse(await created.json()).reason).toBe('ends-before-start');

    await postEdition(
      {
        slug: 'lepin-2033',
        displayName: 'valid',
        startsAt: '2033-05-14T05:00:00+02:00',
        endsAt: '2033-05-14T20:00:00+02:00',
        gpxXml: MINIMAL_GPX,
      },
      cookie,
    );
    const replaced = await app.request('/api/admin/editions/lepin-2033', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ displayName: 'inverted', ...inverted }),
    });
    expect(replaced.status).toBe(400);
    expect(reasonEnvelopeSchema.parse(await replaced.json()).reason).toBe('ends-before-start');
  });

  it('changes only the fields it receives, and judges them with the ones it keeps', async () => {
    const cookie = await adminCookie();
    const created = await postEdition(
      {
        slug: 'lepin-2034',
        displayName: 'Last Loop 2034',
        startsAt: '2034-05-13T05:00:00+02:00',
        endsAt: '2034-05-13T20:00:00+02:00',
        gpxXml: MINIMAL_GPX,
      },
      cookie,
    );
    const { edition } = z.object({ edition: z.looseObject({}) }).parse(await created.json());
    const change = async (body: Record<string, unknown>) =>
      await app.request('/api/admin/editions/lepin-2034', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify(body),
      });

    const renamed = await change({ displayName: 'Renamed' });
    expect(renamed.status).toBe(200);
    expect(await renamed.json()).toEqual({ edition: { ...edition, displayName: 'Renamed' } });

    const inverted = await change({ startsAt: '2034-05-13T21:00:00+02:00' });
    expect(inverted.status).toBe(400);
    expect(reasonEnvelopeSchema.parse(await inverted.json()).reason).toBe('ends-before-start');
  });

  const OTHER_GPX = MINIMAL_GPX.replaceAll('45.55', '45.65');
  const THIRD_GPX = MINIMAL_GPX.replaceAll('45.55', '45.75');

  it.each([
    ['name', 'displayName', 'displayName', 'First', 'Second'],
    ['start', 'startsAt', 'startsAt', '2034-05-13T04:00:00.000Z', '2034-05-13T05:00:00.000Z'],
    ['end', 'endsAt', 'endsAt', '2034-05-13T19:00:00.000Z', '2034-05-13T20:00:00.000Z'],
    ['loop length', 'intervalMinutes', 'intervalMinutes', 45, 30],
    ['track', 'gpxXml', 'gpx', OTHER_GPX, THIRD_GPX],
  ])(
    'refuses the second of two changes of one %s, and takes it once its author saw the first',
    async (_name, sentAs, field, first, second) => {
      const cookie = await adminCookie();
      const answerSchema = z.object({ edition: z.looseObject({}) });
      const created = await postEdition(
        {
          slug: 'lepin-2034',
          displayName: 'Last Loop 2034',
          startsAt: '2034-05-13T05:00:00+02:00',
          endsAt: '2034-05-13T20:00:00+02:00',
          gpxXml: MINIMAL_GPX,
        },
        cookie,
      );
      const opened = answerSchema.parse(await created.json()).edition;
      const change = async (value: unknown, seen: Record<string, unknown>) =>
        await app.request('/api/admin/editions/lepin-2034', {
          method: 'PUT',
          headers: { 'content-type': 'application/json', cookie },
          body: JSON.stringify({ [sentAs]: value, seen: { [field]: seen[field] } }),
        });

      const passed = await change(first, opened);
      expect(passed.status).toBe(200);
      const { edition: kept } = answerSchema.parse(await passed.json());

      const refused = await change(second, opened);
      expect(refused.status).toBe(409);
      expect(await refused.json()).toEqual({ error: 'change-conflict', fields: [field] });
      const read = await app.request('/api/editions/lepin-2034');
      expect(answerSchema.parse(await read.json()).edition).toEqual(kept);

      expect((await change(first, opened)).status).toBe(200);
      expect((await change(second, kept)).status).toBe(200);
    },
  );

  it.each([
    { startsAt: '0000-05-15T05:00:00Z' },
    { endsAt: '9999-12-31T23:59:59-23:59' },
    { displayName: 'a\u0000b' },
  ])('answers 400, never 500, for %o, which Postgres cannot hold', async (change) => {
    const edition = {
      slug: 'lepin-2027',
      displayName: 'Lépin 2027',
      startsAt: '2027-05-15T05:00:00+02:00',
      endsAt: '2027-05-15T20:00:00+02:00',
      gpxXml: MINIMAL_GPX,
    };
    const answer = await postEdition({ ...edition, ...change }, await adminCookie());
    expect(answer.status).toBe(400);
    expect(await answer.json()).not.toHaveProperty('reason');
  });

  it('refuses to create an edition without admin cookie', async () => {
    const response = await postEdition(
      {
        slug: 'lepin-2030',
        displayName: 'no-auth',
        startsAt: '2030-09-14T06:00:00+02:00',
        endsAt: '2030-09-14T22:00:00+02:00',
        gpxXml: MINIMAL_GPX,
      },
      '',
    );
    expect(response.status).toBe(401);
  });

  it('exposes the edition via GET /api/editions/:slug/state', async () => {
    const cookie = await adminCookie();
    await postEdition(
      {
        slug: 'lepin-2031',
        displayName: 'state-probe',
        startsAt: '2031-09-13T06:00:00+02:00',
        endsAt: '2031-09-13T22:00:00+02:00',
        gpxXml: MINIMAL_GPX,
      },
      cookie,
    );
    const stateResponse = await app.request('/api/editions/lepin-2031/state');
    expect(stateResponse.status).toBe(200);
    const stateBody = editionEnvelopeSchema.parse(await stateResponse.json());
    expect(stateBody.edition.slug).toBe('lepin-2031');
  });

  it('answers a deletion with the current edition among those left, and null when none is left', async () => {
    const cookie = await adminCookie();
    for (const year of ['2026', '2027', '2028']) {
      await postEdition(
        {
          slug: `lepin-${year}`,
          displayName: `Last Loop Lépin ${year}`,
          startsAt: `${year}-09-18T06:00:00+02:00`,
          endsAt: `${year}-09-18T22:00:00+02:00`,
          gpxXml: MINIMAL_GPX,
        },
        cookie,
      );
    }
    await transitionEditionStatus('lepin-2026', 'finished');
    const deleteEdition = async (slug: string) => {
      const response = await app.request(`/api/admin/editions/${slug}`, {
        method: 'DELETE',
        headers: { cookie },
      });
      expect(response.status).toBe(200);
      const body: unknown = await response.json();
      const current = await app.request('/api/editions/current');
      expect(body).toEqual({
        slug,
        deleted: true,
        ...z.object({ edition: z.unknown() }).parse(await current.json()),
      });
      return deletionSchema.parse(body).edition;
    };

    expect((await deleteEdition('lepin-2027'))?.slug).toBe('lepin-2028');
    expect((await deleteEdition('lepin-2028'))?.slug).toBe('lepin-2026');
    await transitionEditionStatus('lepin-2026', 'setup');
    expect(await deleteEdition('lepin-2026')).toBeNull();
  });

  it('keeps an edition under its slug when an update names another', async () => {
    const cookie = await adminCookie();
    const schedule = { startsAt: '2032-09-18T06:00:00+02:00', endsAt: '2032-09-18T22:00:00+02:00' };
    await postEdition(
      { slug: 'lepin-2032', displayName: 'slug-probe', ...schedule, gpxXml: MINIMAL_GPX },
      cookie,
    );

    const response = await app.request('/api/admin/editions/lepin-2032', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ slug: 'lepin-renamed', displayName: 'renamed', ...schedule }),
    });

    expect(response.status).toBe(200);
    const stored = await getAllEditions();
    expect(stored.map((edition) => [edition.slug, edition.displayName])).toEqual([
      ['lepin-2032', 'renamed'],
    ]);
  });
});
