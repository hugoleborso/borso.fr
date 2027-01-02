import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  openConnectionsForConcurrentRequests,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import { makeEdition, makeRunner } from '../../../test/fixtures';
import { didInsertEdition } from '../edition/edition.repository';
import { didInsertRunner } from '../runner/runner.repository';
import {
  catchupPunch,
  correctPunch,
  listEditionPunches,
  listManualDidNotFinishes,
  PunchConflictError,
  PunchRejectedError,
  recordManualDidNotFinish,
  registerPunch,
  registerSelfPunch,
  voidPunch,
} from './punch.service';
import { getDatabase } from '../database/client';
import { findPunchRecorder } from './punch.repository';

const ORGANISER_ACCOUNT_ID = 'google-sub-organiser';

// @FollowsBlueprint test-repository-integration
describe('punch.service', () => {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  beforeEach(async () => {
    await truncateAllTables();
    await didInsertEdition(makeEdition({ status: 'live' }));
    await didInsertRunner(getDatabase(), makeRunner('alice'));
  });

  it('records which organiser punched, then which one corrected and voided the punch', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const punch = await registerPunch(
      { editionSlug: 'lepin-2026', runnerSlug: 'alice' },
      new Date(),
      ORGANISER_ACCOUNT_ID,
    );
    expect(await findPunchRecorder(punch.id)).toBe(ORGANISER_ACCOUNT_ID);
    await correctPunch(
      punch.id,
      {
        finishedAt: '2026-09-19T06:31:00+02:00',
        seen: { finishedAt: punch.finishedAt.toISOString() },
      },
      new Date(),
      'google-sub-second',
    );
    expect(await findPunchRecorder(punch.id)).toBe('google-sub-second');
    await voidPunch(punch.id, new Date(), 'google-sub-third');
    expect(await findPunchRecorder(punch.id)).toBe('google-sub-third');
  });

  it('rejects punches before the race starts', async () => {
    vi.setSystemTime(new Date('2026-09-19T05:30:00+02:00'));
    await expect(
      registerPunch(
        { editionSlug: 'lepin-2026', runnerSlug: 'alice' },
        new Date(),
        ORGANISER_ACCOUNT_ID,
      ),
    ).rejects.toBeInstanceOf(PunchRejectedError);
  });

  it('persists a valid punch with loop_index 1', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const punch = await registerPunch(
      { editionSlug: 'lepin-2026', runnerSlug: 'alice' },
      new Date(),
      ORGANISER_ACCOUNT_ID,
    );
    expect(punch.loopIndex).toBe(1);
    expect(punch.voidedAt).toBeNull();
  });

  it('throws PunchConflictError on second punch for the same loop', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    await registerPunch(
      { editionSlug: 'lepin-2026', runnerSlug: 'alice' },
      new Date(),
      ORGANISER_ACCOUNT_ID,
    );
    await expect(
      registerPunch(
        { editionSlug: 'lepin-2026', runnerSlug: 'alice' },
        new Date(),
        ORGANISER_ACCOUNT_ID,
      ),
    ).rejects.toBeInstanceOf(PunchConflictError);
  });

  it('punches a runner again for a loop whose punch was voided', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const mistaken = await registerPunch(
      { editionSlug: 'lepin-2026', runnerSlug: 'alice' },
      new Date(),
      ORGANISER_ACCOUNT_ID,
    );
    await voidPunch(mistaken.id, new Date(), ORGANISER_ACCOUNT_ID);

    const repunched = await registerPunch(
      { editionSlug: 'lepin-2026', runnerSlug: 'alice' },
      new Date(),
      ORGANISER_ACCOUNT_ID,
    );

    expect(repunched.loopIndex).toBe(mistaken.loopIndex);
    expect(repunched.id).not.toBe(mistaken.id);
    const stored = await listEditionPunches('lepin-2026');
    expect(
      stored
        .map((punch) => ({
          id: punch.id,
          loopIndex: punch.loopIndex,
          voided: punch.voidedAt !== null,
        }))
        .toSorted((left, right) => Number(right.voided) - Number(left.voided)),
    ).toEqual([
      { id: mistaken.id, loopIndex: 1, voided: true },
      { id: repunched.id, loopIndex: 1, voided: false },
    ]);
  });

  it('keeps one punch when the same runner is punched twice at the same instant', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const input = { editionSlug: 'lepin-2026', runnerSlug: 'alice' };
    await openConnectionsForConcurrentRequests();

    const outcomes = await Promise.allSettled([
      registerPunch(input, new Date(), ORGANISER_ACCOUNT_ID),
      registerPunch(input, new Date(), ORGANISER_ACCOUNT_ID),
    ]);

    const accepted = outcomes.filter((outcome) => outcome.status === 'fulfilled');
    const refusedAsConflicts = outcomes.flatMap((outcome) =>
      outcome.status === 'rejected' ? [outcome.reason instanceof PunchConflictError] : [],
    );
    expect(accepted).toHaveLength(1);
    expect(refusedAsConflicts).toEqual([true]);
    expect(await listEditionPunches('lepin-2026')).toHaveLength(1);
  });

  it('keeps one punch when a catch-up and a live punch land on the same loop at once', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    await openConnectionsForConcurrentRequests();

    const outcomes = await Promise.allSettled([
      registerPunch(
        { editionSlug: 'lepin-2026', runnerSlug: 'alice' },
        new Date(),
        ORGANISER_ACCOUNT_ID,
      ),
      catchupPunch(
        { editionSlug: 'lepin-2026', runnerSlug: 'alice', loopIndex: 1 },
        new Date(),
        ORGANISER_ACCOUNT_ID,
      ),
    ]);

    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    expect(await listEditionPunches('lepin-2026')).toHaveLength(1);
  });

  it('refuses a catch-up for a loop that has not started yet', async () => {
    const duringLoopTwo = new Date('2026-09-19T07:30:00+02:00');
    await expect(
      catchupPunch(
        { editionSlug: 'lepin-2026', runnerSlug: 'alice', loopIndex: 3 },
        duringLoopTwo,
        ORGANISER_ACCOUNT_ID,
      ),
    ).rejects.toMatchObject({ name: 'PunchRejectedError', reason: 'race-not-started' });
    expect(await listEditionPunches('lepin-2026')).toHaveLength(0);
  });

  it('times a catch-up as a full loop, ending one millisecond before the next top, as a correction made now', async () => {
    const enteredAt = new Date('2026-09-19T09:10:00+02:00');
    const punch = await catchupPunch(
      { editionSlug: 'lepin-2026', runnerSlug: 'alice', loopIndex: 2 },
      enteredAt,
      ORGANISER_ACCOUNT_ID,
    );
    expect(punch.finishedAt).toEqual(new Date('2026-09-19T07:59:59.999+02:00'));
    expect(punch.source).toBe('admin');
    expect(punch.correctedAt).toEqual(enteredAt);
    const [stored] = await listEditionPunches('lepin-2026');
    expect(stored).toMatchObject({
      finishedAt: punch.finishedAt,
      source: 'admin',
      correctedAt: enteredAt,
    });
  });

  it('puts a runner recorded out back in the race when a catch-up is entered for him', async () => {
    await recordManualDidNotFinish(
      { editionSlug: 'lepin-2026', runnerSlug: 'alice', outAtLoop: 1, reason: 'late' },
      new Date('2026-09-19T08:01:00+02:00'),
    );
    await catchupPunch(
      { editionSlug: 'lepin-2026', runnerSlug: 'alice', loopIndex: 2 },
      new Date('2026-09-19T08:05:00+02:00'),
      ORGANISER_ACCOUNT_ID,
    );
    expect(await listManualDidNotFinishes('lepin-2026')).toEqual([]);
  });

  it('void + correct: marks the rows accordingly', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const punch = await registerPunch(
      { editionSlug: 'lepin-2026', runnerSlug: 'alice' },
      new Date(),
      ORGANISER_ACCOUNT_ID,
    );
    const corrected = await correctPunch(
      punch.id,
      {
        finishedAt: '2026-09-19T06:31:00+02:00',
        seen: { finishedAt: punch.finishedAt.toISOString() },
      },
      new Date('2026-09-19T06:35:00+02:00'),
      ORGANISER_ACCOUNT_ID,
    );
    expect(corrected.correctedAt).not.toBeNull();
    const voided = await voidPunch(
      punch.id,
      new Date('2026-09-19T06:40:00+02:00'),
      ORGANISER_ACCOUNT_ID,
    );
    expect(voided.voidedAt).not.toBeNull();
    expect(await listEditionPunches('lepin-2026')).toMatchObject([
      {
        id: punch.id,
        finishedAt: new Date('2026-09-19T06:31:00+02:00'),
        correctedAt: new Date('2026-09-19T06:35:00+02:00'),
        voidedAt: new Date('2026-09-19T06:40:00+02:00'),
      },
    ]);
  });

  it('records a runner out once when he is recorded out twice at once', async () => {
    await openConnectionsForConcurrentRequests();
    const decidedAt = new Date('2026-09-19T07:01:00+02:00');
    const outcomes = await runWithWritesToTableHeld(
      'manual_dnfs',
      2,
      async () =>
        await Promise.allSettled([
          recordManualDidNotFinish(
            { editionSlug: 'lepin-2026', runnerSlug: 'alice', outAtLoop: 1, reason: 'manual' },
            decidedAt,
          ),
          recordManualDidNotFinish(
            { editionSlug: 'lepin-2026', runnerSlug: 'alice', outAtLoop: 2, reason: 'late' },
            decidedAt,
          ),
        ]),
    );

    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    expect(await listManualDidNotFinishes('lepin-2026')).toHaveLength(1);
  });

  it('records a manual DNF', async () => {
    const didNotFinish = await recordManualDidNotFinish(
      { editionSlug: 'lepin-2026', runnerSlug: 'alice', outAtLoop: 1, reason: 'manual' },
      new Date('2026-09-19T07:01:00+02:00'),
    );
    expect(didNotFinish.reason).toBe('manual');
  });

  const RUNNER_ACCOUNT_ID = 'google-sub-alice';
  const FIFTY_SIX_METRES_NORTH_OF_TRACK_START = { lat: 45.5505, lng: 5.78 };
  const ONE_KILOMETRE_NORTH_OF_TRACK_START = { lat: 45.56, lng: 5.78 };

  it('self-punch: persists a punch with source=self and the metadata fields', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const punch = await registerSelfPunch(
      {
        editionSlug: 'lepin-2026',
        runnerSlug: 'alice',
        clientLat: FIFTY_SIX_METRES_NORTH_OF_TRACK_START.lat,
        clientLng: FIFTY_SIX_METRES_NORTH_OF_TRACK_START.lng,
        clientAccuracyM: 12,
      },
      {
        ranByAccountId: null,
        recordedByAccountId: RUNNER_ACCOUNT_ID,
        userAgent: 'Mozilla/5.0 Test',
      },
      new Date(),
    );
    expect(punch.source).toBe('self');
    expect(punch.clientLat).toBe(FIFTY_SIX_METRES_NORTH_OF_TRACK_START.lat);
    expect(punch.clientLng).toBe(FIFTY_SIX_METRES_NORTH_OF_TRACK_START.lng);
    expect(punch.clientAccuracyM).toBe(12);
    expect(punch.distanceFromCenterM).not.toBeNull();
    expect(punch.distanceFromCenterM).toBeLessThan(100);
    expect(punch.userAgent).toBe('Mozilla/5.0 Test');
    expect(punch.loopIndex).toBe(1);
  });

  it('self-punch: records distance metadata when coordinates are provided (no longer used for rejection)', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const punch = await registerSelfPunch(
      {
        editionSlug: 'lepin-2026',
        runnerSlug: 'alice',
        clientLat: ONE_KILOMETRE_NORTH_OF_TRACK_START.lat,
        clientLng: ONE_KILOMETRE_NORTH_OF_TRACK_START.lng,
        clientAccuracyM: 8,
      },
      { ranByAccountId: null, recordedByAccountId: RUNNER_ACCOUNT_ID, userAgent: 'ua' },
      new Date(),
    );
    expect(punch.source).toBe('self');
    expect(punch.distanceFromCenterM).not.toBeNull();
  });

  it('self-punch: accepts null coordinates (geoloc removed from the client flow)', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const punch = await registerSelfPunch(
      {
        editionSlug: 'lepin-2026',
        runnerSlug: 'alice',
        clientLat: null,
        clientLng: null,
        clientAccuracyM: null,
      },
      { ranByAccountId: null, recordedByAccountId: RUNNER_ACCOUNT_ID, userAgent: 'ua' },
      new Date(),
    );
    expect(punch.source).toBe('self');
    expect(punch.distanceFromCenterM).toBeNull();
    expect(punch.clientLat).toBeNull();
  });

  it('self-punch: rejects before the race starts', async () => {
    vi.setSystemTime(new Date('2026-09-19T05:30:00+02:00'));
    await expect(
      registerSelfPunch(
        {
          editionSlug: 'lepin-2026',
          runnerSlug: 'alice',
          clientLat: FIFTY_SIX_METRES_NORTH_OF_TRACK_START.lat,
          clientLng: FIFTY_SIX_METRES_NORTH_OF_TRACK_START.lng,
          clientAccuracyM: null,
        },
        { ranByAccountId: null, recordedByAccountId: RUNNER_ACCOUNT_ID, userAgent: null },
        new Date(),
      ),
    ).rejects.toMatchObject({ name: 'PunchRejectedError', reason: 'race-not-started' });
  });

  it('self-punch: conflicts with an existing admin punch on the same loop', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    await registerPunch(
      { editionSlug: 'lepin-2026', runnerSlug: 'alice' },
      new Date(),
      ORGANISER_ACCOUNT_ID,
    );
    await expect(
      registerSelfPunch(
        {
          editionSlug: 'lepin-2026',
          runnerSlug: 'alice',
          clientLat: FIFTY_SIX_METRES_NORTH_OF_TRACK_START.lat,
          clientLng: FIFTY_SIX_METRES_NORTH_OF_TRACK_START.lng,
          clientAccuracyM: null,
        },
        { ranByAccountId: null, recordedByAccountId: RUNNER_ACCOUNT_ID, userAgent: null },
        new Date(),
      ),
    ).rejects.toBeInstanceOf(PunchConflictError);
  });
});
