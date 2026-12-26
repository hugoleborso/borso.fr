import type { EarlierChange } from './earlier-change.core';

// @FollowsBlueprint test-fixtures-object-mother
export function buildEarlierChange(overrides: Partial<EarlierChange> = {}): EarlierChange {
  return {
    key: 'key-1',
    memberId: 'member-1',
    root: 'tasks',
    sequence: 1,
    method: 'PUT',
    path: '/api/tasks/task-1',
    body: '{"title":"Strings"}',
    headers: { 'content-type': 'application/json' },
    madeAt: 0,
    state: 'waiting',
    canSendAgain: false,
    isOverdueReported: false,
    ...overrides,
  };
}
