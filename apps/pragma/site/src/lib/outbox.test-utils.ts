import type { KeptChange } from './outbox.core';

export function buildKeptChange(overrides: Partial<KeptChange> = {}): KeptChange {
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
    serverErrors: null,
    ...overrides,
  };
}
