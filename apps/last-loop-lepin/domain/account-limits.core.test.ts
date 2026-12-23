import { describe, expect, it } from 'vitest';
import {
  MAXIMUM_DISPLAY_NAME_LENGTH,
  MAXIMUM_EMAIL_LENGTH,
  MAXIMUM_PASSWORD_LENGTH,
  MINIMUM_PASSWORD_LENGTH,
  PASSWORD_RESET_MAXIMUM_REQUESTS,
  PASSWORD_RESET_WINDOW_MINUTES,
} from './account-limits.core';

// @FollowsBlueprint test-pure-unit
describe('account limits', () => {
  it('asks a password of at least 8 characters, as the operator set', () => {
    expect(MINIMUM_PASSWORD_LENGTH).toBe(8);
    expect(MAXIMUM_PASSWORD_LENGTH).toBeGreaterThan(MINIMUM_PASSWORD_LENGTH);
  });

  it('accepts the longest address the mail standard allows and a full name', () => {
    expect(MAXIMUM_EMAIL_LENGTH).toBe(254);
    expect(MAXIMUM_DISPLAY_NAME_LENGTH).toBe(80);
  });

  it('gives one address 5 reset links in 60 minutes', () => {
    expect(PASSWORD_RESET_MAXIMUM_REQUESTS).toBe(5);
    expect(PASSWORD_RESET_WINDOW_MINUTES).toBe(60);
  });
});
