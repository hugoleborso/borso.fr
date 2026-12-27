import { digestTrack } from '@domain/track-digest.core';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  holdWritesToTable,
  openConnectionsForConcurrentRequests,
  runSecondWhileFirstWaitsOnHold,
  runWhileWaitingOnHold,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import { eq } from 'drizzle-orm';
import { parseGpx } from '../helpers/gpx/gpx.core';
import { editionsTable } from './edition.schema';
import { computeSunriseSunset } from '../helpers/sun/sun.core';
import { listPassagesForEdition } from '../passage/passage.repository';
import { stationPassagesTable } from '../passage/passage.schema';
import { listEditionPunches, seedPunch } from '../punch/punch.service';
import { runnersTable } from '../runner/runner.schema';
import { createRunner, listRunners } from '../runner/runner.service';
import { getDatabase } from '../database/client';
import { removeSetupEdition } from './edition-removal.service';
import {
  createEdition,
  EditionAlreadyExistsError,
  EditionNotFoundError,
  EditionNotInSetupError,
  EditionPartChangedError,
  EditionScheduleInvertedError,
  getAllEditions,
  getEdition,
  replaceSetupEdition,
  transitionEditionStatus,
} from './edition.service';
import type { RaceEdition } from './edition.types';

const GPX_STARTING_IN_BRITTANY = `<?xml version="1.0"?><gpx><trk><trkseg>
  <trkpt lat="48.11" lon="-1.68"><ele>40</ele></trkpt>
  <trkpt lat="48.115" lon="-1.675"><ele>45</ele></trkpt>
</trkseg></trk></gpx>`;

type EditionChange = Partial<Omit<Parameters<typeof replaceSetupEdition>[1], 'seen'>>;

function changeAsSeen(seenEdition: RaceEdition, change: EditionChange) {
  const { displayName, startsAt, endsAt, intervalMinutes } = seenEdition;
  const fields = { displayName, startsAt, endsAt, intervalMinutes };
  return {
    ...fields,
    ...change,
    seen: { ...fields, trackDigest: digestTrack(seenEdition.gpx) },
  };
}

async function change(slug: string, wanted: EditionChange): Promise<RaceEdition> {
  return replaceSetupEdition(slug, changeAsSeen(await getEdition(slug), wanted));
}

const RESCHEDULED = {
  displayName: 'Rescheduled',
  startsAt: new Date('2027-09-18T06:00:00Z'),
  endsAt: new Date('2027-09-18T20:00:00Z'),
};

const THIRD_GPX = `<?xml version="1.0"?><gpx><trk><trkseg>
  <trkpt lat="44.10" lon="4.10"><ele>100</ele></trkpt>
  <trkpt lat="44.12" lon="4.12"><ele>190</ele></trkpt>
</trkseg></trk></gpx>`;

const MINIMAL_GPX = `<?xml version="1.0"?><gpx><trk><trkseg>
  <trkpt lat="45.55" lon="5.78"><ele>400</ele></trkpt>
  <trkpt lat="45.555" lon="5.785"><ele>500</ele></trkpt>
</trkseg></trk></gpx>`;

const passageIn = (editionSlug: string) => ({
  editionSlug,
  runnerSlug: 'runner-one',
  loopIndex: 1,
  stationId: 'col',
  passedAt: new Date(),
  source: 'admin',
  recordedByAccountId: 'organiser',
  createdAt: new Date(),
});

const PUNCH_BEFORE_THE_REMOVAL = {
  id: '00000000-0000-4000-8000-000000000001',
  editionSlug: 'lepin-svc-cascade',
  runnerSlug: 'runner-one',
  loopIndex: 1,
  finishedAt: new Date('2026-09-19T05:00:00Z'),
  correctedAt: null,
  voidedAt: null,
  source: 'admin',
  clientLat: null,
  clientLng: null,
  clientAccuracyM: null,
  distanceFromCenterM: null,
  userAgent: null,
  ranByAccountId: null,
} as const;

function input(slug = 'lepin-svc-1') {
  return {
    slug,
    displayName: 'svc test',
    startsAt: new Date('2026-09-19T06:00:00+02:00'),
    endsAt: new Date('2026-09-19T22:00:00+02:00'),
    gpxXml: MINIMAL_GPX,
  };
}

// @FollowsBlueprint test-repository-integration
describe('edition.service', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('createEdition parses GPX and computes sunrise/sunset', async () => {
    const edition = await createEdition(input());
    expect(edition.gpx.distanceMeters).toBeGreaterThan(0);
    expect(edition.sunriseAt.getTime()).toBeLessThan(edition.sunsetAt.getTime());
    expect(edition.status).toBe('setup');
  });

  it('rejects startsAt >= endsAt on create and on replace, and stores neither', async () => {
    const endingBeforeTheStart = new Date('2026-09-19T05:00:00+02:00');
    await expect(
      createEdition({ ...input('lepin-svc-inverted'), endsAt: endingBeforeTheStart }),
    ).rejects.toBeInstanceOf(EditionScheduleInvertedError);
    expect(await getAllEditions()).toEqual([]);

    await createEdition(input());
    await expect(change('lepin-svc-1', { endsAt: endingBeforeTheStart })).rejects.toBeInstanceOf(
      EditionScheduleInvertedError,
    );
    expect((await getEdition('lepin-svc-1')).endsAt).toEqual(input().endsAt);
  });

  it('throws EditionAlreadyExistsError on duplicate slug', async () => {
    await createEdition(input('lepin-svc-dup'));
    await expect(createEdition(input('lepin-svc-dup'))).rejects.toBeInstanceOf(
      EditionAlreadyExistsError,
    );
  });

  it('createEdition answers EditionAlreadyExistsError to the second of two simultaneous creates', async () => {
    await openConnectionsForConcurrentRequests();

    const outcomes = await runWithWritesToTableHeld(
      'editions',
      2,
      async () =>
        await Promise.allSettled([
          createEdition(input('lepin-svc-race')),
          createEdition(input('lepin-svc-race')),
        ]),
    );

    const refusals = outcomes.flatMap((outcome): unknown[] =>
      outcome.status === 'rejected' ? [outcome.reason] : [],
    );
    expect(refusals).toHaveLength(1);
    expect(refusals[0]).toBeInstanceOf(EditionAlreadyExistsError);
    expect((await getAllEditions()).map((edition) => edition.slug)).toEqual(['lepin-svc-race']);
  });

  it('creates an edition with tops an hour apart when no interval is given', async () => {
    const edition = await createEdition(input('lepin-svc-default-interval'));
    expect(edition.intervalMinutes).toBe(60);
    expect((await getEdition('lepin-svc-default-interval')).intervalMinutes).toBe(60);
  });

  it('refuses to replace the schedule, the track or the name once the edition has started', async () => {
    await createEdition(input('lepin-svc-live-replace'));
    await transitionEditionStatus('lepin-svc-live-replace', 'live');

    await expect(
      change('lepin-svc-live-replace', {
        displayName: 'renamed',
        startsAt: new Date('2026-09-20T06:00:00+02:00'),
        endsAt: new Date('2026-09-20T22:00:00+02:00'),
        gpxXml: GPX_STARTING_IN_BRITTANY,
      }),
    ).rejects.toBeInstanceOf(EditionNotInSetupError);
    const kept = await getEdition('lepin-svc-live-replace');
    expect(kept.displayName).toBe('svc test');
    expect(kept.startsAt).toEqual(input().startsAt);
    expect(kept.gpx.startLatLng).toEqual({ lat: 45.55, lng: 5.78 });
  });

  it('recomputes sunrise and sunset when the start moves and again when the track is replaced', async () => {
    await createEdition(input('lepin-svc-sun'));
    const winterStart = new Date('2026-12-19T06:00:00+01:00');
    const winterEnd = new Date('2026-12-19T22:00:00+01:00');

    const moved = await change('lepin-svc-sun', {
      startsAt: winterStart,
      endsAt: winterEnd,
    });
    expect(moved).toMatchObject(computeSunriseSunset({ lat: 45.55, lng: 5.78 }, winterStart));

    const retraced = await change('lepin-svc-sun', {
      gpxXml: GPX_STARTING_IN_BRITTANY,
    });
    expect(retraced).toMatchObject(computeSunriseSunset({ lat: 48.11, lng: -1.68 }, winterStart));
    expect(await getEdition('lepin-svc-sun')).toMatchObject(
      computeSunriseSunset({ lat: 48.11, lng: -1.68 }, winterStart),
    );
  });

  it('getEdition throws EditionNotFoundError for unknown slug', async () => {
    await expect(getEdition('does-not-exist')).rejects.toBeInstanceOf(EditionNotFoundError);
  });

  it('transitionEditionStatus is a no-op when the status is already current', async () => {
    await createEdition(input('lepin-svc-status'));
    await expect(transitionEditionStatus('lepin-svc-status', 'setup')).resolves.toMatchObject({
      status: 'setup',
    });
    const edition = await getEdition('lepin-svc-status');
    expect(edition.status).toBe('setup');
  });

  it('transitionEditionStatus moves setup → live → finished → setup', async () => {
    await createEdition(input('lepin-svc-go-live'));
    for (const status of ['live', 'finished', 'setup'] as const) {
      expect(await transitionEditionStatus('lepin-svc-go-live', status)).toEqual(
        await getEdition('lepin-svc-go-live'),
      );
      expect((await getEdition('lepin-svc-go-live')).status).toBe(status);
    }
  });

  it('refuses a start pressed on an old page once the race is finished, and leaves it finished', async () => {
    await createEdition(input('lepin-svc-old-page'));
    await transitionEditionStatus('lepin-svc-old-page', 'live');
    const finished = await transitionEditionStatus('lepin-svc-old-page', 'finished');

    await expect(transitionEditionStatus('lepin-svc-old-page', 'live')).rejects.toMatchObject({
      name: 'EditionPartChangedError',
      parts: ['status'],
      current: finished,
    });
    expect(await getEdition('lepin-svc-old-page')).toEqual(finished);
  });

  it('answers a start with the name another organiser gave the edition while it started', async () => {
    await createEdition(input('lepin-svc-renamed'));
    await openConnectionsForConcurrentRequests();
    const started = await runWhileWaitingOnHold(
      async (transaction) =>
        await transaction
          .update(editionsTable)
          .set({ displayName: 'New name' })
          .where(eq(editionsTable.slug, 'lepin-svc-renamed')),
      async () => await transitionEditionStatus('lepin-svc-renamed', 'live'),
      async () => await Promise.resolve(),
    );
    expect(started).toMatchObject({ displayName: 'New name', status: 'live' });
  });

  it('removes a passage recorded while the edition is being deleted', async () => {
    const editionSlug = 'lepin-svc-late-passage';
    await createEdition(input(editionSlug));
    await createRunner({ editionSlug, displayName: 'Runner One' });
    await openConnectionsForConcurrentRequests();
    await runWhileWaitingOnHold(
      async (transaction) =>
        await transaction
          .select()
          .from(runnersTable)
          .where(eq(runnersTable.editionSlug, editionSlug))
          .for('update'),
      async () => {
        await removeSetupEdition(editionSlug);
      },
      async (transaction) =>
        await transaction.insert(stationPassagesTable).values(passageIn(editionSlug)),
    );
    expect(await listPassagesForEdition(editionSlug)).toEqual([]);
  });

  it('getAllEditions returns the row count', async () => {
    await createEdition(input('lepin-svc-a'));
    await createEdition(input('lepin-svc-b'));
    const editions = await getAllEditions();
    expect(editions.length).toBeGreaterThanOrEqual(2);
  });

  it('removeSetupEdition takes the runners, bibs, punches and passages with it', async () => {
    const runnerWithBib = {
      editionSlug: 'lepin-svc-cascade',
      displayName: 'Runner One',
      bib: 7,
    };
    await createEdition(input('lepin-svc-cascade'));
    await createRunner(runnerWithBib);
    expect(await listRunners('lepin-svc-cascade')).toHaveLength(1);
    await getDatabase().insert(stationPassagesTable).values(passageIn('lepin-svc-cascade'));
    await seedPunch(PUNCH_BEFORE_THE_REMOVAL);

    await removeSetupEdition('lepin-svc-cascade');
    expect(await listRunners('lepin-svc-cascade')).toHaveLength(0);

    await createEdition(input('lepin-svc-cascade'));
    expect(await listRunners('lepin-svc-cascade')).toHaveLength(0);
    expect(await listPassagesForEdition('lepin-svc-cascade')).toEqual([]);
    expect(await listEditionPunches('lepin-svc-cascade')).toEqual([]);
    await createRunner(runnerWithBib);
    expect((await listRunners('lepin-svc-cascade')).map((runner) => runner.bib)).toEqual([7]);
  });

  it.each([
    ['deletes', async (seen: RaceEdition) => removeSetupEdition(seen.slug)],
    [
      'reschedules',
      async (seen: RaceEdition) => replaceSetupEdition(seen.slug, changeAsSeen(seen, RESCHEDULED)),
    ],
  ])(
    'never lets a write that %s an edition land on one started meanwhile',
    async (_what, write) => {
      const slug = 'lepin-svc-start-race';
      const seen = await createEdition(input(slug));
      await createRunner({ editionSlug: slug, displayName: 'Runner One' });
      await openConnectionsForConcurrentRequests();

      const outcome = await runWhileWaitingOnHold(
        async (transaction) =>
          await transaction
            .update(editionsTable)
            .set({ status: 'live' })
            .where(eq(editionsTable.slug, slug)),
        async () => await Promise.allSettled([write(seen)]),
        async () => await Promise.resolve(),
      );

      expect(outcome).toMatchObject([
        { status: 'rejected', reason: expect.any(EditionNotInSetupError) },
      ]);
      expect(await getEdition(slug)).toEqual({ ...seen, status: 'live' });
      expect(await listRunners(slug)).toHaveLength(1);
    },
  );

  it.each([
    ['a start', async (slug: string) => transitionEditionStatus(slug, 'live')],
    [
      'a new runner',
      async (slug: string) => createRunner({ editionSlug: slug, displayName: 'Alice' }),
    ],
  ])(
    'refuses %s that reaches an edition being deleted, and keeps nothing',
    async (_what, write) => {
      const slug = 'lepin-svc-delete-first';
      await createEdition(input(slug));

      const [removed, late] = await runSecondWhileFirstWaitsOnHold(
        holdWritesToTable('runners'),
        async () => await Promise.allSettled([removeSetupEdition(slug)]),
        async () => await Promise.allSettled([write(slug)]),
      );

      expect(removed).toMatchObject([{ status: 'fulfilled' }]);
      expect(late).toMatchObject([
        { status: 'rejected', reason: expect.any(EditionNotFoundError) },
      ]);
      expect(await getAllEditions()).toEqual([]);
      expect(await listRunners(slug)).toEqual([]);
    },
  );

  const RENAMED = { displayName: 'renamed' };
  const FASTER = { intervalMinutes: 45 };
  const EARLIER = {
    startsAt: new Date('2026-06-20T05:00:00+02:00'),
    endsAt: new Date('2026-06-20T21:00:00+02:00'),
  };
  const RETRACED = { gpxXml: GPX_STARTING_IN_BRITTANY };

  it.each([
    ['a name, then a loop length', RENAMED, FASTER],
    ['a loop length, then a name', FASTER, RENAMED],
    ['a schedule, then a track', EARLIER, RETRACED],
    ['a track, then a schedule', RETRACED, EARLIER],
  ])(
    'keeps both changes of two organisers who change different parts at once: %s',
    async (_what, first, second) => {
      const seen = await createEdition(input());
      await openConnectionsForConcurrentRequests();

      await runSecondWhileFirstWaitsOnHold(
        holdWritesToTable('editions'),
        async () => await replaceSetupEdition(seen.slug, changeAsSeen(seen, first)),
        async () => await replaceSetupEdition(seen.slug, changeAsSeen(seen, second)),
      );

      const { gpxXml, ...fields } = { gpxXml: MINIMAL_GPX, ...first, ...second };
      const stored = await getEdition(seen.slug);
      expect(stored).toMatchObject(fields);
      const startLatLng = parseGpx(gpxXml).startLatLng;
      expect(stored.gpx.startLatLng).toEqual(startLatLng);
      expect(stored).toMatchObject(computeSunriseSunset(startLatLng, stored.startsAt));
    },
  );

  it.each([
    [['displayName'], RENAMED, { displayName: 'other name', intervalMinutes: 30 }],
    [['track'], RETRACED, { gpxXml: THIRD_GPX, intervalMinutes: 30 }],
    [
      ['displayName', 'track'],
      { ...RENAMED, ...RETRACED },
      { displayName: 'other name', gpxXml: THIRD_GPX },
    ],
  ])(
    'refuses the later of two changes to the %s, writes nothing of it, and takes it once seen',
    async (parts, first, second) => {
      const seen = await createEdition(input());
      await openConnectionsForConcurrentRequests();

      const [saved, refusal] = await runSecondWhileFirstWaitsOnHold(
        holdWritesToTable('editions'),
        async () => await replaceSetupEdition(seen.slug, changeAsSeen(seen, first)),
        async () =>
          await Promise.allSettled([replaceSetupEdition(seen.slug, changeAsSeen(seen, second))]),
      );

      expect(refusal).toMatchObject([
        { status: 'rejected', reason: expect.any(EditionPartChangedError) },
      ]);
      expect(refusal).toMatchObject([{ reason: { parts, current: saved } }]);
      expect(await getEdition(seen.slug)).toEqual(saved);

      const { gpxXml, ...fields } = { gpxXml: null, ...second };
      const taken = await replaceSetupEdition(seen.slug, changeAsSeen(saved, second));
      expect(taken).toMatchObject(fields);
      expect(taken.gpx.startLatLng).toEqual(
        gpxXml === null ? saved.gpx.startLatLng : parseGpx(gpxXml).startLatLng,
      );
    },
  );

  it('refuses a merged schedule that would end before it starts, though each change alone is ordered', async () => {
    const seen = await createEdition(input());
    const shortened = await replaceSetupEdition(
      seen.slug,
      changeAsSeen(seen, { endsAt: new Date('2026-09-19T10:00:00+02:00') }),
    );

    const refusal = replaceSetupEdition(
      seen.slug,
      changeAsSeen(seen, { startsAt: new Date('2026-09-19T12:00:00+02:00') }),
    );

    await expect(refusal).rejects.toBeInstanceOf(EditionScheduleInvertedError);
    await expect(refusal).rejects.toMatchObject({ current: shortened });
    expect(await getEdition(seen.slug)).toEqual(shortened);
  });

  it('removeSetupEdition refuses an edition that has already started', async () => {
    await createEdition(input('lepin-svc-live-delete'));
    await transitionEditionStatus('lepin-svc-live-delete', 'live');
    await createRunner({
      editionSlug: 'lepin-svc-live-delete',
      displayName: 'Runner Two',
    });

    await expect(removeSetupEdition('lepin-svc-live-delete')).rejects.toThrow();
    expect((await getEdition('lepin-svc-live-delete')).status).toBe('live');
    expect(await listRunners('lepin-svc-live-delete')).toHaveLength(1);
  });
});
