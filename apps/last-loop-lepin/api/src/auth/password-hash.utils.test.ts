import { describe, expect, it } from 'vitest';
import { hashPassword, hashWithFreshSalt, isPasswordMatchingHash } from './password-hash.utils';

const SALT = Buffer.from('00112233445566778899aabbccddeeff', 'hex');
const OTHER_SALT = Buffer.from('ffeeddccbbaa99887766554433221100', 'hex');
const PASSWORD = 'correct horse battery';
const KEY_HEX_LENGTH = 128;

// @FollowsBlueprint test-pure-unit
describe('hashPassword', () => {
  it('writes the scheme, the salt and a 64-byte key, separated by dollars', async () => {
    const [scheme, salt, key, ...rest] = (await hashPassword(PASSWORD, SALT)).split('$');
    expect([scheme, salt, rest]).toEqual(['scrypt', SALT.toString('hex'), []]);
    expect(key).toMatch(new RegExp(`^[0-9a-f]{${KEY_HEX_LENGTH}}$`));
  });

  it('gives the same hash for the same password and salt, and another for another salt', async () => {
    expect(await hashPassword(PASSWORD, SALT)).toBe(await hashPassword(PASSWORD, SALT));
    expect(await hashPassword(PASSWORD, OTHER_SALT)).not.toBe(await hashPassword(PASSWORD, SALT));
  });
});

// @FollowsBlueprint test-pure-unit
describe('hashWithFreshSalt', () => {
  it('draws a 16-byte salt per hash, and each hash still verifies', async () => {
    const first = await hashWithFreshSalt(PASSWORD);
    const second = await hashWithFreshSalt(PASSWORD);
    expect(first.split('$')[1]).toMatch(/^[0-9a-f]{32}$/);
    expect(first.split('$')[1]).not.toBe(second.split('$')[1]);
    expect(await isPasswordMatchingHash(PASSWORD, first)).toBe(true);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isPasswordMatchingHash', () => {
  it('accepts the password the hash was made from', async () => {
    expect(await isPasswordMatchingHash(PASSWORD, await hashPassword(PASSWORD, SALT))).toBe(true);
  });

  it('refuses another password, even one character off', async () => {
    const stored = await hashPassword(PASSWORD, SALT);
    expect(await isPasswordMatchingHash('correct horse batterY', stored)).toBe(false);
  });

  it('refuses a hash of another scheme or with an extra part', async () => {
    const [, salt, key] = (await hashPassword(PASSWORD, SALT)).split('$');
    expect(await isPasswordMatchingHash(PASSWORD, `bcrypt$${salt}$${key}`)).toBe(false);
    expect(await isPasswordMatchingHash(PASSWORD, `scrypt$${salt}$${key}$extra`)).toBe(false);
  });

  it('refuses a hash whose salt or key is not hex, or is missing', async () => {
    const [, salt, key] = (await hashPassword(PASSWORD, SALT)).split('$');
    expect(await isPasswordMatchingHash(PASSWORD, `scrypt$zz$${key}`)).toBe(false);
    expect(await isPasswordMatchingHash(PASSWORD, `scrypt$${salt}$${key}0`)).toBe(false);
    expect(await isPasswordMatchingHash(PASSWORD, `scrypt$${salt}z$${key}`)).toBe(false);
    expect(await isPasswordMatchingHash(PASSWORD, `scrypt$${salt}`)).toBe(false);
    expect(await isPasswordMatchingHash(PASSWORD, 'scrypt')).toBe(false);
  });

  it('refuses a key shorter than 64 bytes instead of comparing unequal lengths', async () => {
    const [, salt, key = ''] = (await hashPassword(PASSWORD, SALT)).split('$');
    expect(await isPasswordMatchingHash(PASSWORD, `scrypt$${salt}$${key.slice(2)}`)).toBe(false);
  });
});
