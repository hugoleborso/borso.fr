import { beforeEach, describe, expect, it } from 'vitest';
import { truncateAllTables } from '../../../test/database-utils';
import { makeEdition, makeRunner } from '../../../test/fixtures';
import { didInsertEdition } from '../edition/edition.repository';
import { findRunner, didInsertRunner, listRunnersForEdition } from './runner.repository';
import { getDatabase } from '../database/client';

// @FollowsBlueprint test-repository-integration
describe('runner.repository', () => {
  beforeEach(async () => {
    await truncateAllTables();
    await didInsertEdition(makeEdition({ status: 'setup' }));
  });

  it('didInsertRunner + findRunner round-trip', async () => {
    await didInsertRunner(getDatabase(), makeRunner('alice'));
    const found = await findRunner('lepin-2026', 'alice');
    expect(found?.slug).toBe('alice');
  });

  it('findRunner returns null on unknown slug', async () => {
    const found = await findRunner('lepin-2026', 'ghost');
    expect(found).toBeNull();
  });

  it('listRunnersForEdition returns the roster scoped to the edition', async () => {
    await didInsertRunner(getDatabase(), makeRunner('alice'));
    await didInsertRunner(getDatabase(), makeRunner('bob'));
    const roster = await listRunnersForEdition('lepin-2026');
    expect(roster.map((entry) => entry.slug).toSorted()).toEqual(['alice', 'bob']);
  });
});
