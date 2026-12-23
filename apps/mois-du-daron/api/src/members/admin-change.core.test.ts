import { describe, expect, it } from 'vitest';
import {
  type AdminChange,
  assertAdminChangeIsAllowed,
  assertPasswordCanBeReplaced,
} from './admin-change.core';

const MEMBER = { id: 'papa-poule', isFirstAdmin: false };
const FIRST_ADMIN = { id: 'chef-atelier', isFirstAdmin: true };

function decide(actorId: string, target: AdminChange['target'], isAdmin: boolean) {
  return () => {
    assertAdminChangeIsAllowed({ actorId, target, isAdmin });
  };
}

// @FollowsBlueprint test-pure-unit
describe('assertAdminChangeIsAllowed', () => {
  it('lets an admin name a member, and remove another admin', () => {
    expect(decide('mamie-gateau', MEMBER, true)).not.toThrow();
    expect(decide('mamie-gateau', MEMBER, false)).not.toThrow();
  });

  it('lets a right that is already there be given again', () => {
    expect(decide(MEMBER.id, MEMBER, true)).not.toThrow();
    expect(decide('mamie-gateau', FIRST_ADMIN, true)).not.toThrow();
  });

  it('lets no admin remove themselves, the first admin included', () => {
    expect(decide(MEMBER.id, MEMBER, false)).toThrow('own-admin-rights');
    expect(decide(FIRST_ADMIN.id, FIRST_ADMIN, false)).toThrow('own-admin-rights');
  });

  it('lets nobody remove the first admin', () => {
    expect(decide('mamie-gateau', FIRST_ADMIN, false)).toThrow('first-admin-protected');
  });
});

describe('assertPasswordCanBeReplaced', () => {
  it('lets the password of any other member be replaced', () => {
    expect(() => {
      assertPasswordCanBeReplaced('papa poule', 'chef atelier');
    }).not.toThrow();
  });

  it('keeps the password of the first admin', () => {
    expect(() => {
      assertPasswordCanBeReplaced('chef atelier', 'chef atelier');
    }).toThrow('first-admin-protected');
  });

  it('keeps every password while nobody can tell who the first admin is', () => {
    expect(() => {
      assertPasswordCanBeReplaced('papa poule', null);
    }).toThrow('first-admin-protected');
  });
});
