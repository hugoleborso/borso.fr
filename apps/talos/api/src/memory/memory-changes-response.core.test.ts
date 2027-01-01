import { describe, expect, it } from 'vitest';
import { TalosError } from '../helpers/errors/talos-error.types';
import {
  composeChangeResponse,
  composeResponseAfterChunk,
  composeUnfinishedResponse,
  describeFailure,
  isBatchRunning,
  LONGEST_RUN_MILLISECONDS,
  readStoredResponse,
} from './memory-changes-response.core';

const RESULT = { index: 0, op: 'state.set', status: 'created' as const };

describe('composeChangeResponse', () => {
  it('counts the applied operations and marks each chunk', () => {
    expect(
      composeChangeResponse(
        [RESULT],
        [
          { from: 0, to: 0 },
          { from: 1, to: 1 },
        ],
        [true],
        null,
      ),
    ).toEqual({
      applied: 1,
      replayed: false,
      results: [RESULT],
      chunks: [
        { from: 0, to: 0, committed: true },
        { from: 1, to: 1, committed: false },
      ],
    });
  });

  it('carries the failure that stopped a later chunk', () => {
    expect(
      composeChangeResponse(
        [],
        [],
        [],
        new TalosError('memory-conflict', { message: 'source déjà écrite' }),
      ).error,
    ).toBe('source déjà écrite');
  });
});

describe('describeFailure', () => {
  it('names a refusal by its message, then its code, and hides anything else', () => {
    expect(describeFailure(new TalosError('memory-conflict'))).toBe('memory-conflict');
    expect(describeFailure(new Error('connection refused'))).toBe('erreur inattendue');
  });
});

describe('readStoredResponse', () => {
  it('replays a stored response marked as replayed', () => {
    const stored = JSON.stringify(
      composeChangeResponse([RESULT], [{ from: 0, to: 0 }], [true], null),
    );
    expect(readStoredResponse(stored)).toMatchObject({ applied: 1, replayed: true });
  });
});

describe('composeUnfinishedResponse', () => {
  const chunks = [
    { from: 0, to: 1 },
    { from: 2, to: 2 },
  ];

  it('says which chunks are written and that the batch stopped before its end', () => {
    const response = composeUnfinishedResponse(
      [{ index: 0, op: 'state.set', status: 'updated' }],
      chunks,
      [true, false],
    );
    expect(response).toEqual({
      applied: 1,
      replayed: false,
      results: [{ index: 0, op: 'state.set', status: 'updated' }],
      chunks: [
        { from: 0, to: 1, committed: true },
        { from: 2, to: 2, committed: false },
      ],
      error: 'lot interrompu avant la fin',
    });
  });
});

describe('composeResponseAfterChunk', () => {
  const chunks = [
    { from: 0, to: 0 },
    { from: 1, to: 1 },
    { from: 2, to: 2 },
  ];

  it('stores the batch as unfinished until its last chunk is written', () => {
    const middle = composeResponseAfterChunk([RESULT], chunks, 1);
    expect(middle.chunks.map((chunk) => chunk.committed)).toEqual([true, true, false]);
    expect(middle).toMatchObject({ applied: 1, error: 'lot interrompu avant la fin' });
    const last = composeResponseAfterChunk([RESULT], chunks, 2);
    expect(last.chunks.map((chunk) => chunk.committed)).toEqual([true, true, true]);
    expect(last).not.toHaveProperty('error');
  });
});

describe('isBatchRunning', () => {
  const chunks = [{ from: 0, to: 1 }];
  const startedAt = new Date('2026-12-07T12:00:00Z');
  const after = (milliseconds: number) => new Date(startedAt.getTime() + milliseconds);

  it('holds for an unfinished batch until no Lambda can still be running it', () => {
    const unfinished = composeUnfinishedResponse([], chunks, []);
    expect(isBatchRunning(unfinished, startedAt, after(0))).toBe(true);
    expect(isBatchRunning(unfinished, startedAt, after(LONGEST_RUN_MILLISECONDS - 1))).toBe(true);
    expect(isBatchRunning(unfinished, startedAt, after(LONGEST_RUN_MILLISECONDS))).toBe(false);
  });

  it('is false for a batch that finished or failed', () => {
    const finished = composeChangeResponse([], chunks, [true], null);
    const failed = composeChangeResponse([], chunks, [false], new Error('boom'));
    expect(isBatchRunning(finished, startedAt, after(0))).toBe(false);
    expect(isBatchRunning(failed, startedAt, after(0))).toBe(false);
  });
});
