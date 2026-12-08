import { describe, expect, it } from 'vitest';
import { MEMORY_SHORTCUTS, selectShortcutCountLine } from './memory-shortcuts.core';

const LOADED = {
  awaitedCommitmentCount: 2,
  owedCommitmentCount: 0,
  readyDraftCount: 4,
  reconnectCount: 3,
  dueRecurringTaskCount: 1,
};

const PENDING = {
  awaitedCommitmentCount: undefined,
  owedCommitmentCount: undefined,
  readyDraftCount: undefined,
  reconnectCount: undefined,
  dueRecurringTaskCount: undefined,
};

// @FollowsBlueprint test-pure-unit
describe('MEMORY_SHORTCUTS', () => {
  it('lists the six doors in the order of the grid', () => {
    expect(MEMORY_SHORTCUTS.map((shortcut) => shortcut.to)).toStrictEqual([
      '/commitments',
      '/drafts',
      '/relations',
      '/recurring',
      '/runs',
      '/history',
    ]);
  });
});

describe('selectShortcutCountLine', () => {
  it('reads each tile its count, zero included', () => {
    expect(selectShortcutCountLine('commitments', LOADED)).toStrictEqual([
      { key: 'memory.shortcuts.awaited', count: 2 },
      { key: 'memory.shortcuts.owed', count: 0 },
    ]);
    expect(selectShortcutCountLine('drafts', LOADED)).toStrictEqual([
      { key: 'memory.shortcuts.ready', count: 4 },
    ]);
    expect(selectShortcutCountLine('relations', LOADED)).toStrictEqual([
      { key: 'memory.shortcuts.reconnect', count: 3 },
    ]);
    expect(selectShortcutCountLine('recurring', LOADED)).toStrictEqual([
      { key: 'memory.shortcuts.overdue', count: 1 },
    ]);
  });

  it('gives no line to the runs and the history', () => {
    expect(selectShortcutCountLine('runs', LOADED)).toBeNull();
    expect(selectShortcutCountLine('history', LOADED)).toBeNull();
  });

  it('gives no line while a count is pending or failed, so it never reads as zero', () => {
    expect(selectShortcutCountLine('drafts', PENDING)).toBeNull();
    expect(
      selectShortcutCountLine('recurring', { ...LOADED, dueRecurringTaskCount: undefined }),
    ).toBeNull();
    expect(
      selectShortcutCountLine('commitments', { ...LOADED, owedCommitmentCount: undefined }),
    ).toBeNull();
  });
});
