import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  copyAccountsIntoAccountHandling,
  countRows,
  readRows,
  seedLegacyMember,
  truncateAllTables,
} from '../../../test/database-utils';

const REGISTERED_AT = new Date('2026-11-23T20:00:00.000Z');
const BASE64_LINE_BYTES = 57;
const LONG_KEY_BYTES = 77;

const copiedUserSchema = z.array(
  z.object({ id: z.string(), name: z.string(), username: z.string() }),
);
const copiedPasskeySchema = z.array(
  z.object({
    id: z.string(),
    user_id: z.string(),
    public_key: z.string(),
    counter: z.number(),
    aaguid: z.string().nullable(),
  }),
);

// @FollowsBlueprint test-back-e2e
describe('the copy of accounts into Better Auth', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('copies an account and its passkey, keeping ids, counter and the key bytes on one line', async () => {
    const accountId = randomUUID();
    const longKey = Uint8Array.from({ length: LONG_KEY_BYTES }, (_, index) => index);
    await seedLegacyMember({
      accountId,
      name: 'Hugo',
      credentialId: 'credential-1',
      cosePublicKey: longKey,
      counter: 7,
      createdAt: REGISTERED_AT,
    });

    await copyAccountsIntoAccountHandling();

    expect(LONG_KEY_BYTES).toBeGreaterThan(BASE64_LINE_BYTES);
    expect(
      copiedUserSchema.parse(await readRows('SELECT id, name, username FROM auth_user', [])),
    ).toEqual([{ id: accountId, name: 'Hugo', username: `Hugo-${accountId}` }]);
    expect(
      copiedPasskeySchema.parse(
        await readRows('SELECT id, user_id, public_key, counter, aaguid FROM auth_passkey', []),
      ),
    ).toEqual([
      {
        id: 'credential-1',
        user_id: accountId,
        public_key: Buffer.from(longKey).toString('base64'),
        counter: 7,
        aaguid: null,
      },
    ]);
  });

  it('writes nothing more when it runs a second time', async () => {
    await seedLegacyMember({
      accountId: randomUUID(),
      name: 'Hugo',
      credentialId: 'credential-1',
      cosePublicKey: Uint8Array.from([1, 2, 3]),
      counter: 0,
      createdAt: REGISTERED_AT,
    });

    await copyAccountsIntoAccountHandling();
    await copyAccountsIntoAccountHandling();

    expect(await countRows('SELECT count(*) FROM auth_user', [])).toBe(1);
    expect(await countRows('SELECT count(*) FROM auth_passkey', [])).toBe(1);
  });
});
