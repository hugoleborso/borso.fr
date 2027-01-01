import { describe, expect, it } from 'vitest';
import {
  decideAccountAccess,
  httpStatusForAuthDenial,
  isOrganiser,
  isOverBudget,
  isPasswordResetTokenMalformed,
  isRequestOriginRejected,
  normaliseEmail,
  PASSWORD_RESET_BUDGET,
  PASSWORD_SIGN_IN_BUDGET,
  parseAllowedOrigins,
  parseEmailList,
  SESSION_TTL_SECONDS,
  chooseGoogleAccountId,
  accountReleasingTheEmail,
  signInMethodOf,
  windowFloorFor,
} from './auth.core';

// @FollowsBlueprint test-pure-unit
describe('httpStatusForAuthDenial', () => {
  it('answers 401 for a Google token the API could not verify', () => {
    expect(httpStatusForAuthDenial('invalid-token')).toBe(401);
  });

  it('answers 403 for a Google account whose email is not verified', () => {
    expect(httpStatusForAuthDenial('email-unverified')).toBe(403);
  });

  it('answers 500 when the stage has no Google client id', () => {
    expect(httpStatusForAuthDenial('misconfigured')).toBe(500);
  });

  it('answers 401 for an unknown email or a wrong password alike', () => {
    expect(httpStatusForAuthDenial('invalid-credentials')).toBe(401);
  });

  it('answers 429 once an email has run out of sign-in attempts', () => {
    expect(httpStatusForAuthDenial('too-many-attempts')).toBe(429);
  });

  it('answers 409 when the email signs in with the other method or must pick a new password', () => {
    expect(httpStatusForAuthDenial('email-uses-google')).toBe(409);
    expect(httpStatusForAuthDenial('email-uses-password')).toBe(409);
    expect(httpStatusForAuthDenial('password-change-required')).toBe(409);
  });

  it('answers 410 for a reset link that no longer works', () => {
    expect(httpStatusForAuthDenial('reset-link-expired')).toBe(410);
  });
});

// @FollowsBlueprint test-pure-unit
describe('parseAllowedOrigins', () => {
  it('answers null when the variable is unset', () => {
    expect(parseAllowedOrigins(undefined)).toBeNull();
  });

  it('answers null when the variable is empty, which is not an empty allow-list', () => {
    expect(parseAllowedOrigins('')).toBeNull();
  });

  it('splits on commas and trims each entry', () => {
    expect(parseAllowedOrigins('https://a.example , https://b.example')).toEqual([
      'https://a.example',
      'https://b.example',
    ]);
  });

  it('drops the empty entries a trailing comma leaves behind', () => {
    expect(parseAllowedOrigins('https://a.example,,')).toEqual(['https://a.example']);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isRequestOriginRejected', () => {
  const ALLOWED = 'https://a.example';

  it('accepts a GET whatever its origin, since GET changes no state', () => {
    expect(isRequestOriginRejected('GET', 'https://evil.example', ALLOWED)).toBe(false);
  });

  it('accepts a POST when no allow-list is configured', () => {
    expect(isRequestOriginRejected('POST', 'https://evil.example', undefined)).toBe(false);
  });

  it('accepts a POST from an allow-listed origin', () => {
    expect(isRequestOriginRejected('POST', ALLOWED, ALLOWED)).toBe(false);
  });

  it('accepts a POST matching any entry of a multi-origin allow-list', () => {
    const twoOrigins = 'https://a.example,https://b.example';
    expect(isRequestOriginRejected('POST', 'https://a.example', twoOrigins)).toBe(false);
    expect(isRequestOriginRejected('POST', 'https://b.example', twoOrigins)).toBe(false);
  });

  it('rejects a POST from an origin outside the allow-list', () => {
    expect(isRequestOriginRejected('POST', 'https://evil.example', ALLOWED)).toBe(true);
  });

  it('rejects a POST carrying no origin header once an allow-list exists', () => {
    expect(isRequestOriginRejected('POST', undefined, ALLOWED)).toBe(true);
  });

  it('rejects the other state-changing methods on the same rule', () => {
    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      expect(isRequestOriginRejected(method, 'https://evil.example', ALLOWED)).toBe(true);
    }
  });
});

// @FollowsBlueprint test-pure-unit
describe('parseEmailList', () => {
  it('answers no email when the variable is unset or empty', () => {
    expect(parseEmailList(undefined)).toEqual([]);
    expect(parseEmailList('')).toEqual([]);
  });

  it('splits on commas, trims and lowercases each email', () => {
    expect(parseEmailList(' Orga@Example.fr ,benevole@example.fr,')).toEqual([
      'orga@example.fr',
      'benevole@example.fr',
    ]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isOrganiser', () => {
  it('recognises an email listed in an edition config, whatever its case', () => {
    expect(isOrganiser('Camille@Example.fr', 'google', ['camille@example.fr'], [])).toBe(true);
  });

  it('recognises an email listed only in the bootstrap variable', () => {
    expect(isOrganiser('first@example.fr', 'google', [], ['first@example.fr'])).toBe(true);
  });

  it('recognises one organiser among several', () => {
    expect(
      isOrganiser('orga@example.fr', 'google', ['other@example.fr', 'orga@example.fr'], []),
    ).toBe(true);
  });

  it('refuses an email listed nowhere', () => {
    expect(
      isOrganiser('runner@example.fr', 'google', ['orga@example.fr'], ['first@example.fr']),
    ).toBe(false);
  });

  it('compares a listed email that was stored with surrounding spaces', () => {
    expect(isOrganiser('orga@example.fr', 'google', ['  ORGA@example.fr '], [])).toBe(true);
  });

  it('never makes an organiser of a password account, even with a listed email', () => {
    expect(
      isOrganiser('orga@example.fr', 'password', ['orga@example.fr'], ['orga@example.fr']),
    ).toBe(false);
  });

  it('never makes an organiser of an account whose method is unknown', () => {
    expect(isOrganiser('orga@example.fr', null, ['orga@example.fr'], [])).toBe(false);
  });
});

describe('normaliseEmail', () => {
  it('trims and lowercases', () => {
    expect(normaliseEmail('  A@B.FR ')).toBe('a@b.fr');
  });
});

describe('SESSION_TTL_SECONDS', () => {
  it('keeps a session thirty days, so a runner signed in early is still signed in at the shotgun', () => {
    expect(SESSION_TTL_SECONDS).toBe(2_592_000);
  });
});

describe('signInMethodOf', () => {
  it('names Google first, then a password, then nothing', () => {
    expect(signInMethodOf(true, true)).toBe('google');
    expect(signInMethodOf(true, false)).toBe('google');
    expect(signInMethodOf(false, true)).toBe('password');
    expect(signInMethodOf(false, false)).toBeNull();
  });
});

describe('chooseGoogleAccountId', () => {
  it('keeps the account the subject signs in to, then a taken-over account, then the subject itself', () => {
    expect(
      chooseGoogleAccountId({
        subjectOwnerId: 'owner',
        takenOverAccountId: 'taken',
        googleSubject: 'sub',
      }),
    ).toBe('owner');
    expect(
      chooseGoogleAccountId({
        subjectOwnerId: null,
        takenOverAccountId: 'taken',
        googleSubject: 'sub',
      }),
    ).toBe('taken');
    expect(
      chooseGoogleAccountId({
        subjectOwnerId: null,
        takenOverAccountId: null,
        googleSubject: 'sub',
      }),
    ).toBe('sub');
  });
});

describe('accountReleasingTheEmail', () => {
  it('releases the email only from another account that holds it', () => {
    expect(accountReleasingTheEmail('other', 'mine')).toBe('other');
    expect(accountReleasingTheEmail('mine', 'mine')).toBeNull();
    expect(accountReleasingTheEmail(null, 'mine')).toBeNull();
  });
});

describe('the password sign-in budget', () => {
  it('allows 5 attempts per email over 15 minutes', () => {
    expect(PASSWORD_SIGN_IN_BUDGET).toEqual({ maximumAttempts: 5, windowMilliseconds: 900_000 });
  });

  it('allows 5 reset links in 60 minutes', () => {
    expect(PASSWORD_RESET_BUDGET).toEqual({ maximumAttempts: 5, windowMilliseconds: 3_600_000 });
  });

  it('starts the window 15 minutes before now', () => {
    expect(windowFloorFor(new Date('2027-01-17T12:00:00Z'), PASSWORD_SIGN_IN_BUDGET)).toEqual(
      new Date('2027-01-17T11:45:00Z'),
    );
  });

  it('refuses from the sixth attempt, not the fifth', () => {
    expect(isOverBudget(5, PASSWORD_SIGN_IN_BUDGET)).toBe(false);
    expect(isOverBudget(6, PASSWORD_SIGN_IN_BUDGET)).toBe(true);
  });
});

describe('isPasswordResetTokenMalformed', () => {
  it.each([
    ['one character', 'a'],
    ['the letters and digits of a link', 'u2unuitblDGjonSokf85Nfsq'],
    ['a dash and an underscore', 'a-b_c'],
    ['128 characters', 'x'.repeat(128)],
  ])('takes %s', (_case, token) => {
    expect(isPasswordResetTokenMalformed(token)).toBe(false);
  });

  it.each([
    ['nothing', ''],
    ['129 characters', 'x'.repeat(129)],
    ['a character no token has at the start', '%abc'],
    ['a character no token has at the end', 'abc%'],
    ['a null byte, which the database refuses', 'abc\u0000def'],
  ])('refuses %s', (_case, token) => {
    expect(isPasswordResetTokenMalformed(token)).toBe(true);
  });
});

describe('decideAccountAccess', () => {
  const runner = { id: 'lou', isOrganiser: false };
  const organiser = { id: 'hugo', isOrganiser: true };

  it.each(['any-account', 'organiser'] as const)(
    'asks a visitor to sign in first, for %s',
    (access) => {
      expect(decideAccountAccess(access, null)).toEqual({
        ok: false,
        error: 'sign-in-required',
        status: 401,
      });
    },
  );

  it('refuses a runner where an organiser is needed, and lets an organiser through', () => {
    expect(decideAccountAccess('organiser', runner)).toEqual({
      ok: false,
      error: 'organiser-required',
      status: 403,
    });
    expect(decideAccountAccess('organiser', organiser)).toEqual({ ok: true, account: organiser });
  });

  it('lets every account through where any account will do', () => {
    expect(decideAccountAccess('any-account', runner)).toEqual({ ok: true, account: runner });
  });
});
