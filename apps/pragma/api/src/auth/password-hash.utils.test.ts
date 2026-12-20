import { describe, expect, it } from 'vitest';
import { hashPassword, isPasswordMatchingHash } from './password-hash.utils';

const PASSWORD = 'correct-horse-battery';
const ARGON2ID_ENCODED_PREFIX = '$argon2id$v=19$m=65536,t=3,p=4$';

// @FollowsBlueprint test-pure-unit
describe('the member password hash', () => {
  it('writes an argon2id hash with the parameters pragma has always used, salted afresh each time', async () => {
    const first = await hashPassword(PASSWORD);
    const second = await hashPassword(PASSWORD);

    expect(first.startsWith(ARGON2ID_ENCODED_PREFIX)).toBe(true);
    expect(first).not.toBe(second);
  });

  it('accepts the password a hash was written from and refuses any other', async () => {
    const hash = await hashPassword(PASSWORD);

    expect(await isPasswordMatchingHash({ hash, password: PASSWORD })).toBe(true);
    expect(await isPasswordMatchingHash({ hash, password: 'wrong-horse-battery' })).toBe(false);
  });
});
