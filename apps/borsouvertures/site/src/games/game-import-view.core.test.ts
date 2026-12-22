import { describe, expect, it } from 'vitest';
import type { GameImportProgress } from './game-import.types';
import {
  selectImportAction,
  selectImportMessage,
  selectImportShare,
} from './game-import-view.core';

function buildProgress(change: Partial<GameImportProgress>): GameImportProgress {
  return {
    playerName: 'reader',
    status: 'idle',
    gameCount: 0,
    readSteps: 0,
    totalSteps: null,
    canResume: false,
    ...change,
  };
}

// @FollowsBlueprint test-pure-unit
describe('selectImportAction', () => {
  it.each([
    [{ status: 'running', canResume: true }, 5, 'stop'],
    [{ status: 'refused', canResume: true }, 5, 'resume'],
    [{ status: 'imported' }, 1, 'refresh'],
    [{ status: 'idle' }, 0, 'import'],
    [{ status: 'unknown-player', canResume: true }, 0, 'import'],
  ] as const)('offers for %o with %d games kept: %s', (change, storedCount, action) => {
    expect(selectImportAction(buildProgress(change), storedCount)).toBe(action);
  });
});

describe('selectImportMessage', () => {
  it.each([
    [{ status: 'idle' }, 4, 'none'],
    [{ status: 'running' }, 0, 'start'],
    [{ status: 'running', readSteps: 1 }, 0, 'pages'],
    [{ status: 'running', totalSteps: 12 }, 0, 'months'],
    [{ status: 'imported' }, 1, 'imported'],
    [{ status: 'imported' }, 0, 'nothing'],
    [{ status: 'stopped' }, 1, 'stopped'],
    [{ status: 'unknown-player' }, 0, 'unknown-player'],
    [{ status: 'refused' }, 1, 'refused'],
    [{ status: 'offline' }, 1, 'offline'],
    [{ status: 'unreadable' }, 1, 'unreadable'],
  ] as const)('says for %o with %d games kept: %s', (change, storedCount, message) => {
    expect(selectImportMessage(buildProgress(change), storedCount)).toBe(message);
  });
});

describe('selectImportShare', () => {
  it('is known once the site said how many months there are', () => {
    const running = { status: 'running', readSteps: 3 } as const;
    expect(selectImportShare(buildProgress({ ...running, totalSteps: 12 }))).toBe(0.25);
    expect(selectImportShare(buildProgress(running))).toBeNull();
    expect(selectImportShare(buildProgress({ ...running, totalSteps: 0 }))).toBeNull();
  });

  it('is hidden once the import ended', () => {
    const stopped = { status: 'stopped', readSteps: 3, totalSteps: 12 } as const;
    expect(selectImportShare(buildProgress(stopped))).toBeNull();
  });
});
