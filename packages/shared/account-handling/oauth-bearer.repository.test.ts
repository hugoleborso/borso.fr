/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';
import { findAccessTokenOwner } from './oauth-bearer.repository';
import { recordingPostgres } from './recording-postgres.fixture';
import { hashTokenHex } from './token-hash.utils';

const NOW = new Date('2026-12-19T12:00:00.000Z');

describe('findAccessTokenOwner', () => {
  it('looks a live, unrevoked token up by its sha256 and answers its owner', async () => {
    const { database, statements } = recordingPostgres([[['member-1']]]);
    expect(await findAccessTokenOwner(database, 'opaque-token', NOW)).toBe('member-1');
    expect(statements[0]?.query).toContain('"revoked" is null');
    expect(statements[0]?.query).toContain('"expires_at" >');
    expect(statements[0]?.params).toEqual([hashTokenHex('opaque-token'), NOW.toISOString(), 1]);
  });

  it('answers null when no live token matches', async () => {
    const { database } = recordingPostgres([[]]);
    expect(await findAccessTokenOwner(database, 'unknown-token', NOW)).toBeNull();
  });

  it('answers null for a token stored without an owner', async () => {
    const { database } = recordingPostgres([[[null]]]);
    expect(await findAccessTokenOwner(database, 'client-token', NOW)).toBeNull();
  });
});
