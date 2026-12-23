import { describe, expect, it } from 'vitest';
import { selectSectionLabelKey } from './refused-change.core';

// @FollowsBlueprint test-pure-unit
describe('selectSectionLabelKey', () => {
  it('names the section a refused change belongs to', () => {
    expect(selectSectionLabelKey('tasks')).toBe('nav.tasks');
    expect(selectSectionLabelKey('gear-items')).toBe('gear.title');
  });

  it('names the account for a root with no section of its own, such as notifications', () => {
    expect(selectSectionLabelKey('notifications')).toBe('account.title');
  });
});
