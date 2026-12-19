import { beforeEach, describe, expect, it } from 'vitest';
import {
  openConnectionsForConcurrentRequests,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import { makeEdition } from '../../../test/fixtures';
import { getDatabase } from '../database/client';
import { didInsertEdition } from '../edition/edition.repository';
import {
  type ConfirmRunnerInput,
  createConfirmedRunner,
  createRunner,
  NoBibLeftError,
  removeConfirmedRunner,
  getRunner,
  listRunners,
  RunnerAlreadyExistsError,
  RunnerBibTakenError,
  RunnerNotFoundError,
} from './runner.service';

async function confirmRunner(input: ConfirmRunnerInput) {
  return getDatabase().transaction(async (executor) => createConfirmedRunner(executor, input));
}

// @FollowsBlueprint test-repository-integration
describe('runner.service', () => {
  beforeEach(async () => {
    await truncateAllTables();
    await didInsertEdition(makeEdition({ status: 'setup' }));
  });

  it('createRunner inserts + listRunners returns it', async () => {
    const runner = await createRunner({
      editionSlug: 'lepin-2026',
      slug: 'alice',
      displayName: 'Alice',
      bib: 1,
    });
    expect(runner.slug).toBe('alice');
    const list = await listRunners('lepin-2026');
    expect(list).toHaveLength(1);
  });

  it('createRunner defaults photoKey + bib to null', async () => {
    const runner = await createRunner({
      editionSlug: 'lepin-2026',
      slug: 'bob',
      displayName: 'Bob',
    });
    expect(runner.photoKey).toBeNull();
    expect(runner.bib).toBeNull();
  });

  it('createRunner throws RunnerAlreadyExistsError on duplicate slug', async () => {
    await createRunner({
      editionSlug: 'lepin-2026',
      slug: 'carla',
      displayName: 'Carla',
    });
    await expect(
      createRunner({
        editionSlug: 'lepin-2026',
        slug: 'carla',
        displayName: 'Carla again',
      }),
    ).rejects.toBeInstanceOf(RunnerAlreadyExistsError);
  });

  it('createRunner answers RunnerAlreadyExistsError to the second of two simultaneous creates', async () => {
    await openConnectionsForConcurrentRequests();
    const draft = { editionSlug: 'lepin-2026', slug: 'dora', displayName: 'Dora' };

    const outcomes = await runWithWritesToTableHeld(
      'runners',
      2,
      async () => await Promise.allSettled([createRunner(draft), createRunner(draft)]),
    );

    const refusals = outcomes.flatMap((outcome): unknown[] =>
      outcome.status === 'rejected' ? [outcome.reason] : [],
    );
    expect(refusals).toHaveLength(1);
    expect(refusals[0]).toBeInstanceOf(RunnerAlreadyExistsError);
    expect(await listRunners('lepin-2026')).toHaveLength(1);
  });

  it('createRunner answers RunnerBibTakenError to the second of two simultaneous creates of one bib', async () => {
    await openConnectionsForConcurrentRequests();
    const drafts = [
      { editionSlug: 'lepin-2026', slug: 'emma', displayName: 'Emma', bib: 7 },
      { editionSlug: 'lepin-2026', slug: 'fred', displayName: 'Fred', bib: 7 },
    ];

    const outcomes = await runWithWritesToTableHeld(
      'runner_bib_claims',
      2,
      async () => await Promise.allSettled(drafts.map(async (draft) => await createRunner(draft))),
    );

    const refusals = outcomes.flatMap((outcome): unknown[] =>
      outcome.status === 'rejected' ? [outcome.reason] : [],
    );
    expect(refusals).toHaveLength(1);
    expect(refusals[0]).toBeInstanceOf(RunnerBibTakenError);
    expect(await listRunners('lepin-2026')).toHaveLength(1);
  });

  it('createRunner lets several runners of one edition carry no bib', async () => {
    await createRunner({ editionSlug: 'lepin-2026', slug: 'gina', displayName: 'Gina' });
    await createRunner({ editionSlug: 'lepin-2026', slug: 'hugo', displayName: 'Hugo' });
    expect(await listRunners('lepin-2026')).toHaveLength(2);
  });

  it('getRunner throws RunnerNotFoundError on unknown slug', async () => {
    await expect(getRunner('lepin-2026', 'ghost')).rejects.toBeInstanceOf(RunnerNotFoundError);
  });

  it('createConfirmedRunner gives the lowest free solo bib, and relay bibs after the relay offset', async () => {
    await createRunner({ editionSlug: 'lepin-2026', slug: 'ida', displayName: 'Ida', bib: 1 });
    const solo = await confirmRunner({
      editionSlug: 'lepin-2026',
      displayName: 'Camille Roux',
      kind: 'solo',
      accountId: 'google-sub-camille',
      teamId: null,
    });
    const relay = await confirmRunner({
      editionSlug: 'lepin-2026',
      displayName: 'Les Lents',
      kind: 'relay',
      accountId: 'google-sub-louis',
      teamId: 'team-1',
    });
    expect([solo.slug, solo.bib, relay.slug, relay.bib]).toEqual([
      'camille-roux',
      2,
      'les-lents',
      1001,
    ]);
  });

  it('createConfirmedRunner picks another slug when two runners share a name', async () => {
    const input = {
      editionSlug: 'lepin-2026',
      displayName: 'Camille',
      kind: 'solo' as const,
      accountId: 'google-sub-camille',
      teamId: null,
    };
    const first = await confirmRunner(input);
    const second = await confirmRunner({ ...input, accountId: 'google-sub-camille-2' });
    expect([first.slug, second.slug]).toEqual(['camille', 'camille-2']);
  });

  it('createConfirmedRunner gives two simultaneous confirmations two different bibs', async () => {
    await openConnectionsForConcurrentRequests();
    const confirmations = await Promise.all(
      ['Ana', 'Ben', 'Cyd'].map(async (displayName) =>
        confirmRunner({
          editionSlug: 'lepin-2026',
          displayName,
          kind: 'solo',
          accountId: `google-sub-${displayName}`,
          teamId: null,
        }),
      ),
    );
    expect(
      confirmations.map((runner) => runner.bib).toSorted((left, right) => left - right),
    ).toEqual([1, 2, 3]);
  });

  it('createConfirmedRunner refuses when every bib of the range is taken', async () => {
    for (let bib = 1001; bib < 2000; bib += 1) {
      await createRunner({ editionSlug: 'lepin-2026', slug: `r${bib}`, displayName: 'R', bib });
    }
    await expect(
      confirmRunner({
        editionSlug: 'lepin-2026',
        displayName: 'Les Lents',
        kind: 'relay',
        accountId: 'google-sub-louis',
        teamId: 'team-1',
      }),
    ).rejects.toBeInstanceOf(NoBibLeftError);
  });

  it('removeConfirmedRunner frees the runner and its bib', async () => {
    const runner = await confirmRunner({
      editionSlug: 'lepin-2026',
      displayName: 'Camille',
      kind: 'solo',
      accountId: 'google-sub-camille',
      teamId: null,
    });
    await getDatabase().transaction(async (executor) =>
      removeConfirmedRunner(executor, 'lepin-2026', runner.slug),
    );
    expect(await listRunners('lepin-2026')).toEqual([]);
    const next = await confirmRunner({
      editionSlug: 'lepin-2026',
      displayName: 'Louis',
      kind: 'solo',
      accountId: 'google-sub-louis',
      teamId: null,
    });
    expect(next.bib).toBe(1);
  });
});
