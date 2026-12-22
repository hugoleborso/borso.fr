import { authOAuthResourceTable } from '@borso/shared/account-handling/account-handling-schema';
import { beforeEach, describe, expect, it } from 'vitest';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import { ensureOAuthResource } from './oauth-resource.repository';

const NOW = new Date('2026-12-19T12:00:00.000Z');
const RESOURCE = 'https://pragma.example/mcp';

// @FollowsBlueprint test-back-e2e
describe('ensureOAuthResource', () => {
  beforeEach(async () => {
    await truncateAllTables(testDatabase());
  });

  it('inserts the resource once and lets the existing row with that identifier stand', async () => {
    await ensureOAuthResource(testDatabase(), RESOURCE, 'pragma', NOW);
    await ensureOAuthResource(testDatabase(), RESOURCE, 'renamed');

    const rows = await testDatabase().select().from(authOAuthResourceTable);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ identifier: RESOURCE, name: 'pragma', createdAt: NOW });
  });
});
