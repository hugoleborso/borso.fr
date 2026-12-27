import { beforeEach, describe, expect, it } from 'vitest';
import {
  holdWritesToTable,
  type StatementRunner,
} from '@borso/shared/persistence/database/lock-waiters';
import {
  openConnectionsForConcurrentRequests,
  runSecondWhileFirstWaitsOnHold,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import { computeSunriseSunset } from '../helpers/sun/sun.core';
import { createRunner, listRunners } from '../runner/runner.service';
import {
  createEdition,
  EditionAlreadyExistsError,
  EditionNotFoundError,
  EditionNotInSetupError,
  EditionScheduleInvertedError,
  getAllEditions,
  getEdition,
  removeSetupEdition,
  replaceSetupEdition,
  transitionEditionStatus,
} from './edition.service';

const GPX_STARTING_IN_BRITTANY = `<?xml version="1.0"?><gpx><trk><trkseg>
  <trkpt lat="48.11" lon="-1.68"><ele>40</ele></trkpt>
  <trkpt lat="48.115" lon="-1.675"><ele>45</ele></trkpt>
</trkseg></trk></gpx>`;

const MINIMAL_GPX = `<?xml version="1.0"?><gpx><trk><trkseg>
  <trkpt lat="45.55" lon="5.78"><ele>400</ele></trkpt>
  <trkpt lat="45.555" lon="5.785"><ele>500</ele></trkpt>
</trkseg></trk></gpx>`;

function input(slug = 'lepin-svc-1') {
  return {
    slug,
    displayName: 'svc test',
    startsAt: new Date('2026-09-19T06:00:00+02:00'),
    endsAt: new Date('2026-09-19T22:00:00+02:00'),
    gpxXml: MINIMAL_GPX,
  };
}

function holdEdition(slug: string) {
  return async (transaction: StatementRunner) =>
    await transaction.execute(`SELECT slug FROM editions WHERE slug = '${slug}' FOR UPDATE`);
}

async function settle<Result>(work: Promise<Result>): Promise<PromiseSettledResult<Result>> {
  const [outcome] = await Promise.allSettled([work]);
  return outcome;
}

async function sendTrack(slug: string) {
  return await replaceSetupEdition(slug, { gpxXml: GPX_STARTING_IN_BRITTANY });
}

async function rename(slug: string) {
  return await replaceSetupEdition(slug, { displayName: 'renamed' });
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
    await expect(
      replaceSetupEdition('lepin-svc-1', {
        displayName: 'svc test',
        startsAt: input().startsAt,
        endsAt: endingBeforeTheStart,
      }),
    ).rejects.toBeInstanceOf(EditionScheduleInvertedError);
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
      replaceSetupEdition('lepin-svc-live-replace', {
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

  it('refuses a change to a started edition as started even when its track is unreadable', async () => {
    await createEdition(input('lepin-svc-live-unreadable'));
    await transitionEditionStatus('lepin-svc-live-unreadable', 'live');

    await expect(
      replaceSetupEdition('lepin-svc-live-unreadable', {
        ...input(),
        gpxXml: '<html>not a gpx</html>',
      }),
    ).rejects.toBeInstanceOf(EditionNotInSetupError);
  });

  it('recomputes sunrise and sunset when the start moves and again when the track is replaced', async () => {
    await createEdition(input('lepin-svc-sun'));
    const winterStart = new Date('2026-12-19T06:00:00+01:00');
    const winterEnd = new Date('2026-12-19T22:00:00+01:00');

    const moved = await replaceSetupEdition('lepin-svc-sun', {
      displayName: 'svc test',
      startsAt: winterStart,
      endsAt: winterEnd,
    });
    expect(moved).toMatchObject(computeSunriseSunset({ lat: 45.55, lng: 5.78 }, winterStart));

    const retraced = await replaceSetupEdition('lepin-svc-sun', {
      displayName: 'svc test',
      startsAt: winterStart,
      endsAt: winterEnd,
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
    await expect(transitionEditionStatus('lepin-svc-status', 'setup')).resolves.toBeUndefined();
    const edition = await getEdition('lepin-svc-status');
    expect(edition.status).toBe('setup');
  });

  it('transitionEditionStatus moves setup → live', async () => {
    await createEdition(input('lepin-svc-go-live'));
    await transitionEditionStatus('lepin-svc-go-live', 'live');
    const edition = await getEdition('lepin-svc-go-live');
    expect(edition.status).toBe('live');
  });

  it('getAllEditions returns the row count', async () => {
    await createEdition(input('lepin-svc-a'));
    await createEdition(input('lepin-svc-b'));
    const editions = await getAllEditions();
    expect(editions.length).toBeGreaterThanOrEqual(2);
  });

  it('removeSetupEdition takes the roster and its bibs with it, so the slug comes back empty', async () => {
    const runnerWithBib = {
      editionSlug: 'lepin-svc-cascade',
      displayName: 'Runner One',
      bib: 7,
    };
    await createEdition(input('lepin-svc-cascade'));
    await createRunner(runnerWithBib);
    expect(await listRunners('lepin-svc-cascade')).toHaveLength(1);

    await removeSetupEdition('lepin-svc-cascade');
    expect(await listRunners('lepin-svc-cascade')).toHaveLength(0);

    await createEdition(input('lepin-svc-cascade'));
    expect(await listRunners('lepin-svc-cascade')).toHaveLength(0);
    await createRunner({ ...runnerWithBib, displayName: 'Runner Two' });
    expect((await listRunners('lepin-svc-cascade')).map((runner) => runner.bib)).toEqual([7]);
  });

  it('refuses to start an edition while it is being deleted', async () => {
    await createEdition(input('lepin-svc-delete-first'));

    const [removed, started] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('runners'),
      async () => await settle(removeSetupEdition('lepin-svc-delete-first')),
      async () => await settle(transitionEditionStatus('lepin-svc-delete-first', 'live')),
    );

    expect(removed.status).toBe('fulfilled');
    expect(started).toMatchObject({ reason: expect.any(EditionNotFoundError) });
    expect(await getAllEditions()).toEqual([]);
  });

  it('refuses a runner added to an edition being deleted, and keeps no runner', async () => {
    const slug = 'lepin-svc-runner-late';
    await createEdition(input(slug));

    const [removed, added] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('runners'),
      async () => await settle(removeSetupEdition(slug)),
      async () => await settle(createRunner({ editionSlug: slug, displayName: 'Alice' })),
    );

    expect(removed.status).toBe('fulfilled');
    expect(added).toMatchObject({ reason: expect.any(EditionNotFoundError) });
    expect(await listRunners(slug)).toEqual([]);
  });

  it.each([
    ['delete', async (slug: string) => await removeSetupEdition(slug)],
    [
      'replace',
      async (slug: string) =>
        await replaceSetupEdition(slug, { ...input(slug), displayName: 'renamed' }),
    ],
  ])('refuses to %s an edition while it is being started', async (_name, change) => {
    const slug = 'lepin-svc-start-first';
    await createEdition(input(slug));

    const [started, changed] = await runSecondWhileFirstWaitsOnHold(
      holdEdition(slug),
      async () => await settle(transitionEditionStatus(slug, 'live')),
      async () => await settle<unknown>(change(slug)),
    );

    expect(started.status).toBe('fulfilled');
    expect(changed).toMatchObject({ reason: expect.any(EditionNotInSetupError) });
    expect(await getEdition(slug)).toMatchObject({ displayName: 'svc test', status: 'live' });
  });

  it.each([
    ['track arrives first', sendTrack, rename],
    ['rename arrives first', rename, sendTrack],
  ])(
    'keeps the track of one organiser and the rename of another when the %s',
    async (_name, first, second) => {
      const slug = 'lepin-svc-two-replaces';
      await createEdition(input(slug));

      await runSecondWhileFirstWaitsOnHold(
        holdEdition(slug),
        async () => await first(slug),
        async () => await second(slug),
      );

      const stored = await getEdition(slug);
      expect(stored.displayName).toBe('renamed');
      expect(stored.gpx.startLatLng).toEqual({ lat: 48.11, lng: -1.68 });
      expect(stored.startsAt).toEqual(input(slug).startsAt);
      expect(stored.endsAt).toEqual(input(slug).endsAt);
    },
  );

  it('refuses the second of two names sent at once, and keeps the first', async () => {
    const slug = 'lepin-svc-two-names';
    const seen = { displayName: input(slug).displayName };
    await createEdition(input(slug));

    const [first, second] = await runSecondWhileFirstWaitsOnHold(
      holdEdition(slug),
      async () => await settle(replaceSetupEdition(slug, { displayName: 'First', seen })),
      async () => await settle(replaceSetupEdition(slug, { displayName: 'Second', seen })),
    );

    expect(first.status).toBe('fulfilled');
    expect(second).toMatchObject({ reason: { fields: ['displayName'] } });
    expect((await getEdition(slug)).displayName).toBe('First');
  });

  it('refuses the end of one organiser once it falls before the start another moved', async () => {
    const slug = 'lepin-svc-two-schedules';
    const laterStart = new Date('2026-09-19T15:00:00+02:00');
    await createEdition(input(slug));

    const [moved, shortened] = await runSecondWhileFirstWaitsOnHold(
      holdEdition(slug),
      async () => await settle(replaceSetupEdition(slug, { startsAt: laterStart })),
      async () =>
        await settle(replaceSetupEdition(slug, { endsAt: new Date('2026-09-19T12:00:00+02:00') })),
    );

    expect(moved.status).toBe('fulfilled');
    expect(shortened).toMatchObject({ reason: expect.any(EditionScheduleInvertedError) });
    expect(await getEdition(slug)).toMatchObject({
      startsAt: laterStart,
      endsAt: input(slug).endsAt,
    });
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
