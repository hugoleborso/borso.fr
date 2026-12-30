import { describe, expect, it } from 'vitest';
import type { GameImportProgress } from './game-import.types';
import { describeImportForm } from './game-import-view.core';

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

function describeForm(change: Partial<GameImportProgress>, storedCount = 0, typedName = 'reader') {
  return describeImportForm({ progress: buildProgress(change), storedCount, typedName });
}

// @FollowsBlueprint test-pure-unit
describe('the action of the import form', () => {
  it.each([
    [{ status: 'running', canResume: true }, 5, 'stop'],
    [{ status: 'refused', canResume: true }, 5, 'resume'],
    [{ status: 'imported' }, 1, 'refresh'],
    [{ status: 'idle' }, 0, 'import'],
    [{ status: 'unknown-player', canResume: true }, 0, 'import'],
  ] as const)('offers for %o with %d games kept: %s', (change, storedCount, action) => {
    expect(describeForm(change, storedCount).action).toBe(action);
  });
});

describe('the message of the import form', () => {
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
    expect(describeForm(change, storedCount).message).toBe(message);
  });
});

describe('the share of an import', () => {
  it('is known once the site said how many months there are', () => {
    const running = { status: 'running', readSteps: 3 } as const;
    expect(describeForm({ ...running, totalSteps: 12 }).share).toBe(0.25);
    expect(describeForm(running).share).toBeNull();
    expect(describeForm({ ...running, totalSteps: 0 }).share).toBeNull();
  });

  it('is hidden once the import ended', () => {
    const stopped = { status: 'stopped', readSteps: 3, totalSteps: 12 } as const;
    expect(describeForm(stopped).share).toBeNull();
  });
});

describe('the button of the import form', () => {
  it('waits for a name to import, and can always stop an import', () => {
    expect(describeForm({ status: 'idle' }, 0, ' ')).toMatchObject({
      isRunning: false,
      isActionBlocked: true,
    });
    expect(describeForm({ status: 'idle' }).isActionBlocked).toBe(false);
    expect(describeForm({ status: 'running' }, 0, '')).toMatchObject({
      isRunning: true,
      isActionBlocked: false,
    });
  });
});
