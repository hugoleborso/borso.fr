import type { RefusedChange } from './refused-changes.core';

export const CHANGE_METADATA = {
  memberId: 'member-1',
  madeAt: 1,
  serverErrors: 0,
  tries: 1,
  isOverdueReported: false,
  things: [],
};

// @FollowsBlueprint test-fixtures-object-mother
export function buildRefusedChange(over: Partial<RefusedChange> = {}): RefusedChange {
  return {
    key: 'key-1',
    memberId: 'member-1',
    request: 'updateSong',
    metadata: CHANGE_METADATA,
    mutations: [
      {
        collection: 'songs',
        type: 'update',
        key: 'song-1',
        original: { title: 'Naima' },
        modified: { title: 'So What', createdAt: '2026-12-25' },
        changes: { title: 'So What' },
      },
    ],
    status: 409,
    body: { error: 'taken' },
    refusedAt: 2,
    ...over,
  };
}
