import { z } from 'zod';
import { MAXIMUM_EMAIL_LENGTH } from '@domain/account-limits.core';

const TEST_SUBJECT_PREFIX = 'test-';
const MAXIMUM_TEST_SUBJECT_LENGTH = TEST_SUBJECT_PREFIX.length + MAXIMUM_EMAIL_LENGTH;
const MAXIMUM_DISPLAY_NAME_LENGTH = 120;

export const seedFixtureSchema = z.object({
  fixture: z.enum([
    'race-down-to-one-survivor',
    'race-finished',
    'top-with-dnf-candidates',
    'registration-open',
  ]),
});

export const testSignInInputSchema = z.object({
  subject: z.string().min(1).max(MAXIMUM_TEST_SUBJECT_LENGTH),
  email: z.email(),
  displayName: z.string().min(1).max(MAXIMUM_DISPLAY_NAME_LENGTH),
});
