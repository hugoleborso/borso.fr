import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionCookieFor, truncateAllTables } from '../../../test/database-utils';
import { getDatabase } from '../database/client';
import { makeEdition, makePunch, makeRunner } from '../../../test/fixtures';
import { didInsertEdition } from '../edition/edition.repository';
import { EditionNotFoundError, runInKeptEdition } from '../edition/edition.service';
import { insertPunch } from '../punch/punch.repository';
import { didTakeTeamSlot } from '../registration/registration.repository';
import { didInsertRunner } from '../runner/runner.repository';
import { computeStandingsForEdition } from './ranking.service';

// @FollowsBlueprint test-repository-integration
describe('ranking.service', () => {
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
    await didInsertRunner(getDatabase(), makeRunner('bob'));
  });

  it('throws EditionNotFoundError when the edition is unknown', async () => {
    await expect(computeStandingsForEdition('nope', new Date())).rejects.toBeInstanceOf(
      EditionNotFoundError,
    );
  });

  it('returns a Standings with the configured runners', async () => {
    vi.setSystemTime(new Date('2026-09-19T06:30:00+02:00'));
    const standings = await computeStandingsForEdition('lepin-2026', new Date());
    expect(standings.ranked).toHaveLength(2);
    expect(standings.editionSlug).toBe('lepin-2026');
  });

  it('orders survivors before DNF runners', async () => {
    await insertPunch(getDatabase(), makePunch('alice', 1, '2026-09-19T06:55:00+02:00'));
    await insertPunch(getDatabase(), makePunch('alice', 2, '2026-09-19T07:55:00+02:00'));

    vi.setSystemTime(new Date('2026-09-19T08:30:00+02:00'));
    const standings = await computeStandingsForEdition('lepin-2026', new Date());
    expect(standings.ranked[0]?.runner.slug).toBe('alice');
    expect(standings.ranked[0]?.status.kind).toBe('finisher');
    expect(standings.ranked[1]?.status.kind).toBe('dnf');
  });

  it('ranks relay teams apart, naming the member who ran the latest loop', async () => {
    await sessionCookieFor({
      id: 'google-sub-nina',
      email: 'nina@example.fr',
      displayName: 'Nina',
    });
    await didInsertRunner(getDatabase(), {
      editionSlug: 'lepin-2026',
      slug: 'les-lacustres',
      displayName: 'Les Lacustres',
      photoKey: null,
      bib: 1001,
      kind: 'relay',
      accountId: 'google-sub-nina',
      teamId: 'team-lacustres',
    });
    await runInKeptEdition('lepin-2026', async (edition) =>
      didTakeTeamSlot(edition, {
        teamId: 'team-lacustres',
        slotIndex: 1,
        accountId: 'google-sub-nina',
        joinedAt: new Date('2027-01-17T12:00:00Z'),
      }),
    );
    await insertPunch(
      getDatabase(),
      makePunch('les-lacustres', 1, '2026-09-19T06:50:00+02:00', {
        ranByAccountId: 'google-sub-nina',
      }),
    );

    vi.setSystemTime(new Date('2026-09-19T06:55:00+02:00'));
    const standings = await computeStandingsForEdition('lepin-2026', new Date());
    expect(standings.ranked.map((entry) => entry.runner.slug).toSorted()).toEqual(['alice', 'bob']);
    expect(standings.relayRanked.map((entry) => entry.currentRunnerName)).toEqual(['Nina']);
  });
});
