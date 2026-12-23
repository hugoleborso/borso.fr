import { describe, expect, it } from 'vitest';
import { canManageMember, selectRightLabelKey } from './team-member.core';

const MEMBER = { id: 'm2', isAdmin: false, isFirstAdmin: false };
const ADMIN = { ...MEMBER, isAdmin: true };
const FIRST_ADMIN = { ...ADMIN, isFirstAdmin: true };
const VISIT = { ownId: 'm1', phase: 'running' } as const;

// @FollowsBlueprint test-pure-unit
describe('canManageMember', () => {
  it('opens a member and another admin', () => {
    expect(canManageMember(MEMBER, VISIT)).toBe(true);
    expect(canManageMember(ADMIN, { ...VISIT, phase: 'before' })).toBe(true);
  });

  it('never opens oneself nor the first admin', () => {
    expect(canManageMember(ADMIN, { ...VISIT, ownId: 'm2' })).toBe(false);
    expect(canManageMember(FIRST_ADMIN, VISIT)).toBe(false);
  });

  it('opens nobody once the month is over', () => {
    expect(canManageMember(MEMBER, { ...VISIT, phase: 'over' })).toBe(false);
  });
});

describe('selectRightLabelKey', () => {
  it('names the right a member holds, if any', () => {
    expect([MEMBER, ADMIN, FIRST_ADMIN].map(selectRightLabelKey)).toEqual([
      null,
      'team.admin',
      'team.first-admin',
    ]);
  });
});
