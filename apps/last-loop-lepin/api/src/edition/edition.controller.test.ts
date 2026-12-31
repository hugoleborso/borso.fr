import { digestTrack } from '@domain/track-digest.core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { organiserSessionCookie, truncateAllTables } from '../../../test/database-utils';
import { createApp } from '../app';
import { getAllEditions } from './edition.service';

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

const storedEditionSchema = z.object({
  edition: z.object({
    displayName: z.string(),
    startsAt: z.string(),
    endsAt: z.string(),
    intervalMinutes: z.number(),
    gpx: z.object({
      distanceMeters: z.number(),
      elevationGainMeters: z.number(),
      trackJson: z.object({ points: z.array(z.object({ lat: z.number(), lng: z.number() })) }),
    }),
  }),
});

const errorEnvelopeSchema = z.object({ error: z.string() });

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

  async function readSeen(slug: string) {
    const answer = await app.request(`/api/editions/${slug}`);
    const { gpx, ...fields } = storedEditionSchema.parse(await answer.json()).edition;
    return { ...fields, trackDigest: digestTrack(gpx) };
  }

  async function putEdition(slug: string, change: object, seen: object, cookie: string) {
    return app.request(`/api/admin/editions/${slug}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ ...change, seen }),
    });
  }

  it('answers 409 with the part that changed meanwhile and the saved edition, and logs the part', async () => {
    const cookie = await adminCookie();
    await postEdition(
      {
        slug: 'lepin-2027',
        displayName: 'Lépin 2027',
        startsAt: '2027-05-15T05:00:00+02:00',
        endsAt: '2027-05-15T20:00:00+02:00',
        gpxXml: MINIMAL_GPX,
      },
      cookie,
    );
    const seen = await readSeen('lepin-2027');
    const change = { displayName: 'first', intervalMinutes: 45 };
    const first = await putEdition('lepin-2027', { ...seen, ...change }, seen, cookie);
    const { edition } = z.object({ edition: z.unknown() }).parse(await first.json());

    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const later = { ...seen, displayName: 'later', intervalMinutes: 30 };
    const refusal = await putEdition('lepin-2027', later, seen, cookie);
    const event = write.mock.calls.map(([line]) => String(line)).join('');
    write.mockRestore();

    expect(refusal.status).toBe(409);
    expect(await refusal.json()).toEqual({
      error: 'edition-part-changed',
      parts: ['displayName', 'intervalMinutes'],
      current: edition,
    });
    expect(event).toContain('"edition.conflicting_parts":"displayName, intervalMinutes"');
  });

  it('names the current edition in the answer to every write of an edition', async () => {
    const cookie = await adminCookie();
    for (const year of ['2028', '2027']) {
      const created = await postEdition(
        {
          slug: `lepin-${year}`,
          displayName: `Last Loop Lépin ${year}`,
          startsAt: `${year}-09-18T06:00:00+02:00`,
          endsAt: `${year}-09-18T22:00:00+02:00`,
          gpxXml: MINIMAL_GPX,
        },
        cookie,
      );
      expect(await created.json()).toMatchObject({ currentEdition: { slug: `lepin-${year}` } });
    }
    const seen = await readSeen('lepin-2027');
    const later = { ...seen, startsAt: '2029-09-18T06:00:00Z', endsAt: '2029-09-18T22:00:00Z' };
    const moved = await putEdition('lepin-2027', later, seen, cookie);
    expect(await moved.json()).toMatchObject({
      edition: { slug: 'lepin-2027' },
      currentEdition: { slug: 'lepin-2028' },
    });
    const putStatus = async (status: string): Promise<unknown> => {
      const response = await app.request('/api/admin/editions/lepin-2027/status', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ status }),
      });
      return response.json();
    };
    expect(await putStatus('live')).toMatchObject({
      currentEdition: { slug: 'lepin-2027', status: 'live' },
    });
    expect(await putStatus('finished')).toMatchObject({ currentEdition: { slug: 'lepin-2028' } });
    expect(await putStatus('live')).toMatchObject({
      error: 'edition-part-changed',
      parts: ['status'],
      current: { slug: 'lepin-2027', status: 'finished' },
    });
    await putStatus('setup');
    const deleteEdition = async (slug: string): Promise<unknown> => {
      const response = await app.request(`/api/admin/editions/${slug}`, {
        method: 'DELETE',
        headers: { cookie },
      });
      return response.json();
    };
    expect(await deleteEdition('lepin-2027')).toMatchObject({
      slug: 'lepin-2027',
      deleted: true,
      currentEdition: { slug: 'lepin-2028' },
    });
    expect(await deleteEdition('lepin-2028')).toMatchObject({ currentEdition: null });
  });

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
    expect(await created.json()).toMatchObject({
      error: { issues: [{ path: ['endsAt'], message: 'ends-before-start' }] },
    });
    expect((await app.request('/api/editions/lepin-2027')).status).toBe(404);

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
    const replaced = await putEdition(
      'lepin-2033',
      { displayName: 'inverted', ...inverted },
      await readSeen('lepin-2033'),
      cookie,
    );
    expect(replaced.status).toBe(400);
    expect(await replaced.json()).toMatchObject({
      reason: 'ends-before-start',
      current: { displayName: 'valid' },
    });
  });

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

  it('keeps an edition under its slug when an update names another', async () => {
    const cookie = await adminCookie();
    const schedule = { startsAt: '2032-09-18T06:00:00+02:00', endsAt: '2032-09-18T22:00:00+02:00' };
    await postEdition(
      { slug: 'lepin-2032', displayName: 'slug-probe', ...schedule, gpxXml: MINIMAL_GPX },
      cookie,
    );

    const response = await putEdition(
      'lepin-2032',
      { slug: 'lepin-renamed', displayName: 'renamed', ...schedule },
      await readSeen('lepin-2032'),
      cookie,
    );

    expect(response.status).toBe(200);
    const stored = await getAllEditions();
    expect(stored.map((edition) => [edition.slug, edition.displayName])).toEqual([
      ['lepin-2032', 'renamed'],
    ]);
  });
});
