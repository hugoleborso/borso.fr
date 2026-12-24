import { describe, expect, it, vi } from 'vitest';
import {
  CONFLICTED_WRITE_MAX_ATTEMPTS,
  conflictRetryDelayAfter,
  isConflictAbort,
  isWorthRetrying,
  type MeasureCall,
  measuringCallsOf,
  retryingConflictAborts,
  retryingStatement,
  retryingConflictAbortsOf,
  retryOnConflictAbort,
  type Wait,
} from './conflict-abort.core';

async function noWait(): Promise<void> {
  await Promise.resolve();
}

// @FollowsBlueprint test-pure-unit
describe('isConflictAbort', () => {
  it('reads a DSQL or Postgres serialization failure as a conflict', () => {
    expect(isConflictAbort({ code: 'OC000' })).toBe(true);
    expect(isConflictAbort({ code: '40001' })).toBe(true);
    expect(isConflictAbort({ message: 'wrapped', cause: { code: 'OC000' } })).toBe(true);
    expect(isConflictAbort({ cause: { code: '40001' } })).toBe(true);
  });

  it('reads a schema change under a running statement as a conflict', () => {
    expect(isConflictAbort({ code: 'OC001' })).toBe(true);
    expect(
      isConflictAbort({
        code: 'XX000',
        message: 'schema has been updated by another transaction (OC001)',
      }),
    ).toBe(true);
    expect(isConflictAbort({ message: 'change conflicts with another transaction (OC000)' })).toBe(
      true,
    );
    expect(isConflictAbort({ message: 'syntax error at or near "OC001"' })).toBe(false);
  });

  it('reads anything else as a real failure', () => {
    expect(isConflictAbort({ code: '23505' })).toBe(false);
    expect(isConflictAbort({ code: '23505', cause: { code: 'OC000' } })).toBe(false);
    expect(isConflictAbort({ cause: { code: '23505' } })).toBe(false);
    expect(isConflictAbort({ cause: new Error('no code') })).toBe(false);
    expect(isConflictAbort(new Error('timeout'))).toBe(false);
    expect(isConflictAbort('OC000')).toBe(false);
  });
});

describe('isWorthRetrying', () => {
  const conflict = { code: 'OC000' };

  it('retries a conflict abort while attempts remain', () => {
    expect(CONFLICTED_WRITE_MAX_ATTEMPTS).toBe(5);
    expect(isWorthRetrying(conflict, 1)).toBe(true);
    expect(isWorthRetrying(conflict, 4)).toBe(true);
  });

  it('gives up on the last attempt', () => {
    expect(isWorthRetrying(conflict, 5)).toBe(false);
  });

  it('never retries a real failure', () => {
    expect(isWorthRetrying(new Error('timeout'), 1)).toBe(false);
  });
});

describe('conflictRetryDelayAfter', () => {
  it('doubles the wait after each aborted attempt, 1.5 s in all before the last one', () => {
    const waits = [1, 2, 3, 4].map(conflictRetryDelayAfter);

    expect(waits).toStrictEqual([100, 200, 400, 800]);
    expect(waits.reduce((total, wait) => total + wait, 0)).toBe(1500);
  });
});

describe('retryingConflictAborts', () => {
  const conflict = { code: 'OC000' };

  it('answers the first attempt that commits, after a conflict abort', async () => {
    const write = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(conflict)
      .mockResolvedValueOnce('committed');
    await expect(retryingConflictAborts(write, noWait)).resolves.toBe('committed');
    expect(write).toHaveBeenCalledTimes(2);
  });

  it('runs the write once when it commits straight away', async () => {
    const write = vi.fn<() => Promise<string>>().mockResolvedValue('committed');
    await expect(retryingConflictAborts(write, noWait)).resolves.toBe('committed');
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('rethrows the conflict once every attempt has been aborted', async () => {
    const write = vi.fn<() => Promise<string>>().mockRejectedValue(conflict);
    const wait = vi.fn<Wait>().mockResolvedValue(undefined);
    await expect(retryingConflictAborts(write, wait)).rejects.toBe(conflict);
    expect(write).toHaveBeenCalledTimes(CONFLICTED_WRITE_MAX_ATTEMPTS);
    expect(wait.mock.calls.map(([milliseconds]) => milliseconds)).toStrictEqual([
      100, 200, 400, 800,
    ]);
  });

  it('rethrows any other failure without trying again', async () => {
    const failure = new Error('timeout');
    const write = vi.fn<() => Promise<string>>().mockRejectedValue(failure);
    await expect(retryingConflictAborts(write, noWait)).rejects.toBe(failure);
    expect(write).toHaveBeenCalledTimes(1);
  });
});

function conflictError(code: string): Error {
  return Object.assign(new Error(`conflict (${code})`), { code });
}

function startingStatements(outcomes: readonly (string | Error)[]) {
  let started = 0;
  return vi.fn(() => {
    const outcome = outcomes[started] ?? 'rows';
    started += 1;
    const settle = async (): Promise<string> => {
      if (typeof outcome === 'string') return outcome;
      throw outcome;
    };
    return {
      // eslint-disable-next-line unicorn/no-thenable -- stands in for a lazy postgres.js statement, which is a thenable
      then: <First, Second>(
        onFulfilled?: ((rows: string) => First | PromiseLike<First>) | null,
        onRejected?: ((reason: unknown) => Second | PromiseLike<Second>) | null,
      ) => settle().then(onFulfilled, onRejected),
      values: async () => `${await settle()} as values`,
    };
  });
}

describe('retryingStatement', () => {
  it('starts the statement again when the first run lost to a schema change', async () => {
    const start = startingStatements([conflictError('OC001'), 'rows']);
    await expect(retryingStatement(start, noWait)).resolves.toBe('rows');
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('retries the values form the same way', async () => {
    const start = startingStatements([conflictError('OC001'), 'rows']);
    await expect(retryingStatement(start, noWait).values()).resolves.toBe('rows as values');
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('starts nothing before it is awaited and passes any other failure through', async () => {
    const failure = new Error('syntax error');
    const start = startingStatements([failure]);
    const statement = retryingStatement(start, noWait);
    expect(start).not.toHaveBeenCalled();
    await expect(statement).rejects.toBe(failure);
    expect(start).toHaveBeenCalledTimes(1);
  });
});

describe('retryingConflictAbortsOf', () => {
  it('retries what unsafe starts and hands every other member through untouched', async () => {
    const unsafe = startingStatements([conflictError('OC001'), 'rows']);
    const begin = vi.fn(async () => await Promise.resolve('committed'));
    const client = retryingConflictAbortsOf({ unsafe, begin, options: { parsers: {} } }, noWait);

    await expect(client.unsafe()).resolves.toBe('rows');

    expect(unsafe).toHaveBeenCalledTimes(2);
    expect(client.options).toEqual({ parsers: {} });
  });

  it('runs a transaction again whole when it lost to a conflict', async () => {
    const unsafe = startingStatements(['rows']);
    const begin = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(conflictError('OC000'))
      .mockResolvedValueOnce('committed');
    const client = retryingConflictAbortsOf({ unsafe, begin }, noWait);

    await expect(client.begin()).resolves.toBe('committed');

    expect(begin).toHaveBeenCalledTimes(2);
  });
});

const CONFLICT = Object.assign(new Error('change conflicts with another transaction'), {
  code: 'OC000',
});

function failingFirst(failures: readonly Error[]) {
  const queue = [...failures];
  return vi.fn(async () => {
    const failure = queue.shift();
    if (failure !== undefined) throw failure;
    return await Promise.resolve('written');
  });
}

describe('retryOnConflictAbort', () => {
  it('answers the first attempt that commits, after as many conflicts as it may retry', async () => {
    const operation = failingFirst([CONFLICT, CONFLICT, CONFLICT]);

    await expect(retryOnConflictAbort(operation, 3)).resolves.toBe('written');
    expect(operation).toHaveBeenCalledTimes(4);
  });

  it('gives up with the conflict once the retries are spent', async () => {
    const operation = failingFirst([CONFLICT, CONFLICT, CONFLICT]);

    await expect(retryOnConflictAbort(operation, 2)).rejects.toBe(CONFLICT);
    expect(operation).toHaveBeenCalledTimes(3);
  });

  it('never retries a failure that is not a conflict', async () => {
    const refusal = new Error('round-not-played');
    const operation = failingFirst([refusal]);

    await expect(retryOnConflictAbort(operation, 3)).rejects.toBe(refusal);
    expect(operation).toHaveBeenCalledTimes(1);
  });
});

function recordingMeasure() {
  const outcomes: string[] = [];
  const measure: MeasureCall = async (call) => {
    try {
      const answer = await call();
      outcomes.push('answered');
      return answer;
    } catch (error) {
      outcomes.push('failed');
      throw error;
    }
  };
  return { measure, outcomes };
}

function buildClient(started: string[], failure: Error | null = null) {
  const settle = async (query: string): Promise<string> => {
    started.push(query);
    if (failure !== null) throw failure;
    return await Promise.resolve(`rows of ${query}`);
  };
  return {
    options: { parsers: {} },
    unsafe: (query: string) => ({
      // eslint-disable-next-line unicorn/no-thenable -- stands in for a lazy postgres.js statement, which is a thenable
      then: <First, Second>(
        onFulfilled?: ((rows: string) => First | PromiseLike<First>) | null,
        onRejected?: ((reason: unknown) => Second | PromiseLike<Second>) | null,
      ) => settle(query).then(onFulfilled, onRejected),
      values: async () => `${await settle(query)} as values`,
    }),
    begin: async (work: string) => await settle(work),
  };
}

describe('measuringCallsOf', () => {
  it('measures a statement once it is awaited, as rows or as values', async () => {
    const started: string[] = [];
    const { measure, outcomes } = recordingMeasure();
    const client = measuringCallsOf(buildClient(started), measure);

    const statement = client.unsafe('select 1');
    expect(started).toStrictEqual([]);
    await expect(statement).resolves.toBe('rows of select 1');
    await expect(client.unsafe('select 2').values()).resolves.toBe('rows of select 2 as values');

    expect(started).toStrictEqual(['select 1', 'select 2']);
    expect(outcomes).toStrictEqual(['answered', 'answered']);
  });

  it('measures a transaction whole', async () => {
    const { measure, outcomes } = recordingMeasure();
    const client = measuringCallsOf(buildClient([]), measure);

    await expect(client.begin('work')).resolves.toBe('rows of work');

    expect(outcomes).toStrictEqual(['answered']);
  });

  it('passes a failure on to the caller, measured as one', async () => {
    const lost = new Error('connection lost');
    const { measure, outcomes } = recordingMeasure();
    const client = measuringCallsOf(buildClient([], lost), measure);

    await expect(client.unsafe('select 1')).rejects.toBe(lost);
    await expect(client.begin('work')).rejects.toBe(lost);

    expect(outcomes).toStrictEqual(['failed', 'failed']);
  });

  it('hands every other member through untouched', () => {
    const client = measuringCallsOf(buildClient([]), recordingMeasure().measure);

    expect(client.options).toEqual({ parsers: {} });
  });
});
