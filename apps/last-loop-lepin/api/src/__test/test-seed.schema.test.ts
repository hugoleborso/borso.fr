import { describe, expect, it } from 'vitest';
import { seedFixtureSchema, testSignInInputSchema } from './test-seed.schema';

describe('seedFixtureSchema', () => {
  it('accepts each fixture the seeder knows', () => {
    for (const fixture of [
      'race-down-to-one-survivor',
      'race-finished',
      'top-with-dnf-candidates',
      'registration-open',
    ]) {
      expect(seedFixtureSchema.safeParse({ fixture }).success).toBe(true);
    }
  });

  it('refuses a fixture the seeder does not know', () => {
    expect(seedFixtureSchema.safeParse({ fixture: 'race-not-started' }).success).toBe(false);
    expect(seedFixtureSchema.safeParse({}).success).toBe(false);
  });
});

describe('testSignInInputSchema', () => {
  const VALID = { subject: 'test-organiser', email: 'organiser@example.fr', displayName: 'Orga' };

  it('accepts a subject, an email and a name', () => {
    expect(testSignInInputSchema.safeParse(VALID).success).toBe(true);
  });

  it('accepts the subject made from the longest address', () => {
    const subject = `test-${'a'.repeat(254)}`;
    expect(testSignInInputSchema.safeParse({ ...VALID, subject }).success).toBe(true);
  });

  it('refuses an address that is not an email', () => {
    expect(testSignInInputSchema.safeParse({ ...VALID, email: 'organiser' }).success).toBe(false);
  });

  it('refuses an empty subject or name', () => {
    expect(testSignInInputSchema.safeParse({ ...VALID, subject: '' }).success).toBe(false);
    expect(testSignInInputSchema.safeParse({ ...VALID, displayName: '' }).success).toBe(false);
  });
});
