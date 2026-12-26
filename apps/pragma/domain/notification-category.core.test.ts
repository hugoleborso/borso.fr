import { describe, expect, it } from 'vitest';
import { NOTIFICATION_CATEGORIES } from './notification-category.core';

// @FollowsBlueprint test-pure-unit
describe('NOTIFICATION_CATEGORIES', () => {
  it('names the six categories in the order the settings list them', () => {
    expect(NOTIFICATION_CATEGORIES).toEqual([
      'takes',
      'take_comments',
      'songs',
      'sessions',
      'setlists',
      'streak',
    ]);
  });
});
