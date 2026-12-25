import type { NoteStorage } from './device-notes.utils';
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
    isOverdueReported: false,
    ...overrides,
  };
}

export interface FakeNoteStorage extends NoteStorage {
  isRefusing: boolean;
  readonly listNames: () => string[];
}

export function createFakeNoteStorage(): FakeNoteStorage {
  const texts = new Map<string, string>();
  const storage: FakeNoteStorage = {
    isRefusing: false,
    listNames: () => [...texts.keys()],
    getItem: (name) => texts.get(name) ?? null,
    setItem: (name, text) => {
      if (!storage.isRefusing) texts.set(name, text);
      return !storage.isRefusing;
    },
  };
  return storage;
}
