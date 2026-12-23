import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { authUserTable, goalPointsSchema, signInSchema, signUpSchema } from './accounts.schema';

const SIGN_UP = { pseudo: 'Papa Poule', password: 'tournevis' };

// @FollowsBlueprint test-pure-unit
describe('the auth_user table', () => {
  it('holds one row per pseudo, with its goal, its admin right and its photo', () => {
    const config = getTableConfig(authUserTable);
    expect(config.name).toBe('auth_user');
    expect(config.foreignKeys).toEqual([]);
    const uniqueColumns = config.columns.filter((column) => column.isUnique);
    expect(uniqueColumns.map((column) => column.name)).toEqual(['email', 'username']);
    const names = config.columns.map((column) => column.name);
    expect(names).toEqual(expect.arrayContaining(['goal_points', 'is_admin', 'photo_key']));
  });
});

describe('signUpSchema', () => {
  it('keeps the typed case of the pseudo and drops the spaces around it', () => {
    expect(signUpSchema.parse({ ...SIGN_UP, pseudo: '  Papa   Poule ' })).toEqual(SIGN_UP);
  });

  it('refuses a pseudo the rules do not allow', () => {
    expect(signUpSchema.safeParse({ ...SIGN_UP, pseudo: 'p@pa' }).success).toBe(false);
  });

  it.each([
    [7, false],
    [8, true],
    [128, true],
    [129, false],
  ])('answers a password of %i characters with %s', (length, isAccepted) => {
    const password = 'x'.repeat(length);
    expect(signUpSchema.safeParse({ ...SIGN_UP, password }).success).toBe(isAccepted);
  });

  it.each([{ isAdmin: true }, { goalPoints: 300 }])('refuses a body that also sets %o', (extra) => {
    expect(signUpSchema.safeParse({ ...SIGN_UP, ...extra }).success).toBe(false);
  });
});

describe('goalPointsSchema', () => {
  it.each([
    [0, false],
    [1, true],
    [9_999, true],
    [10_000, false],
    [12.5, false],
  ])('answers a goal of %d with %s', (goalPoints, isAccepted) => {
    expect(goalPointsSchema.safeParse(goalPoints).success).toBe(isAccepted);
  });
});

describe('signInSchema', () => {
  it('accepts any password, so a change of the length rule locks nobody out', () => {
    expect(signInSchema.parse({ pseudo: ' Papa Poule ', password: 'x' })).toEqual({
      pseudo: 'Papa Poule',
      password: 'x',
    });
  });

  it('refuses a pseudo made of spaces and an empty password', () => {
    expect(signInSchema.safeParse({ pseudo: '  ', password: 'x' }).success).toBe(false);
    expect(signInSchema.safeParse({ pseudo: 'Papa', password: '' }).success).toBe(false);
  });
});
