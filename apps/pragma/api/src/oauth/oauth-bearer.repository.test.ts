import { authOAuthAccessTokenTable } from '@borso/shared/account-handling/account-handling-schema';
import { beforeEach, describe, expect, it } from 'vitest';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import { hashTokenHex } from '../helpers/crypto/token-hash.utils';
import { findAccessTokenOwner } from './oauth-bearer.repository';

const NOW = new Date('2026-12-19T12:00:00.000Z');
const LATER = new Date('2026-12-19T13:00:00.000Z');
const TOKEN = 'opaque-token';

async function storeToken(
  overrides: Partial<typeof authOAuthAccessTokenTable.$inferInsert> = {},
): Promise<void> {
  await testDatabase()
    .insert(authOAuthAccessTokenTable)
    .values({
      id: 'token-1',
      token: hashTokenHex(TOKEN),
      clientId: 'client-1',
      userId: 'member-1',
      expiresAt: LATER,
      createdAt: NOW,
      scopes: ['pragma'],
      ...overrides,
    });
}

// @FollowsBlueprint test-back-e2e
describe('findAccessTokenOwner', () => {
  beforeEach(async () => {
    await truncateAllTables(testDatabase());
  });

  it('finds a live token by its sha256 and answers its owner', async () => {
    await storeToken();
    expect(await findAccessTokenOwner(testDatabase(), TOKEN, NOW)).toBe('member-1');
  });

  it('answers null for a token nobody was given', async () => {
    await storeToken();
    expect(await findAccessTokenOwner(testDatabase(), 'unknown-token', NOW)).toBeNull();
  });

  it.each([
    ['revoked', { revoked: NOW }],
    ['expired', { expiresAt: NOW }],
    ['stored without an owner', { userId: null }],
  ])('answers null for a token %s', async (_label, overrides) => {
    await storeToken(overrides);
    expect(await findAccessTokenOwner(testDatabase(), TOKEN, NOW)).toBeNull();
  });
});
