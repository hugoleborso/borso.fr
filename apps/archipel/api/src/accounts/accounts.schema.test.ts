import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  authUserTable,
  guestSchema,
  passwordResetSchema,
  passwordSignInSchema,
  profileChangeSchema,
  signUpSchema,
} from './accounts.schema';

// @FollowsBlueprint test-pure-unit
describe('the auth_user table of Archipel', () => {
  it('holds one row per address, a guest flag and the colour a player prefers', () => {
    const config = getTableConfig(authUserTable);
    expect(config.name).toBe('auth_user');
    expect(config.foreignKeys).toEqual([]);
    const columns = config.columns.map((column) => column.name);
    expect(columns).toEqual(expect.arrayContaining(['email', 'is_anonymous', 'colour']));
    expect(config.columns.find((column) => column.name === 'email')?.isUnique).toBe(true);
    expect(config.columns.find((column) => column.name === 'colour')?.notNull).toBe(false);
  });
});

describe('the account payloads', () => {
  it('lowers and trims the address a player types, and asks a password of ten letters or more', () => {
    expect(
      signUpSchema.parse({ email: ' Ada@Example.org ', password: '0123456789', nickname: ' Ada ' }),
    ).toEqual({ email: 'ada@example.org', password: '0123456789', nickname: 'Ada' });
    const atTheLimit = `ada@${'example.'.repeat(31)}fr`;
    expect(passwordSignInSchema.safeParse({ email: atTheLimit, password: 'x' }).success).toBe(true);
    expect(passwordSignInSchema.safeParse({ email: `a${atTheLimit}`, password: 'x' }).success).toBe(
      false,
    );
    expect(
      signUpSchema.safeParse({ email: 'ada@example.org', password: '012345678', nickname: 'Ada' })
        .success,
    ).toBe(false);
  });

  it('lets a guest start with or without a nickname, and nothing else', () => {
    expect(guestSchema.parse({})).toEqual({});
    expect(guestSchema.safeParse({ nickname: 'Théo', admin: true }).success).toBe(false);
  });

  it('accepts any password at sign-in, so a policy change locks nobody out', () => {
    expect(passwordSignInSchema.parse({ email: 'ada@example.org', password: 'x' }).password).toBe(
      'x',
    );
  });

  it('asks a new password of the same length rule at reset', () => {
    expect(passwordResetSchema.safeParse({ token: 't', password: 'short' }).success).toBe(false);
  });

  it('changes only a known colour', () => {
    expect(profileChangeSchema.parse({ colour: 'green' })).toEqual({ colour: 'green' });
    expect(profileChangeSchema.safeParse({ colour: 'pink' }).success).toBe(false);
  });
});
