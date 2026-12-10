import { beforeEach, describe, expect, it } from 'vitest';
import {
  openConnectionsForConcurrentRequests,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import { makeEdition } from '../../../test/fixtures';
import { didInsertEdition } from '../edition/edition.repository';
import {
  createRunner,
  getRunner,
  listRunners,
  RunnerAlreadyExistsError,
  RunnerBibTakenError,
  RunnerNotFoundError,
} from './runner.service';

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
});
