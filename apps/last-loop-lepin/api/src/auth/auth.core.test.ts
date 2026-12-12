import { describe, expect, it } from 'vitest';
import {
  httpStatusForAuthDenial,
  isOrganiser,
  isRequestOriginRejected,
  normaliseEmail,
  parseAllowedOrigins,
  parseEmailList,
  sessionExpiryFrom,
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
    expect(isOrganiser('Camille@Example.fr', ['camille@example.fr'], [])).toBe(true);
  });

  it('recognises an email listed only in the bootstrap variable', () => {
    expect(isOrganiser('first@example.fr', [], ['first@example.fr'])).toBe(true);
  });

  it('recognises one organiser among several', () => {
    expect(isOrganiser('orga@example.fr', ['other@example.fr', 'orga@example.fr'], [])).toBe(true);
  });

  it('refuses an email listed nowhere', () => {
    expect(isOrganiser('runner@example.fr', ['orga@example.fr'], ['first@example.fr'])).toBe(false);
  });

  it('compares a listed email that was stored with surrounding spaces', () => {
    expect(isOrganiser('orga@example.fr', ['  ORGA@example.fr '], [])).toBe(true);
  });
});

describe('normaliseEmail', () => {
  it('trims and lowercases', () => {
    expect(normaliseEmail('  A@B.FR ')).toBe('a@b.fr');
  });
});

describe('sessionExpiryFrom', () => {
  it('keeps a session thirty days, so a runner signed in early is still signed in at the shotgun', () => {
    expect(sessionExpiryFrom(new Date('2027-01-01T12:00:00Z'))).toEqual(
      new Date('2027-01-31T12:00:00Z'),
    );
  });
});
