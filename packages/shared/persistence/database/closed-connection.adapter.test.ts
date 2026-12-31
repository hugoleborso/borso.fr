import postgres from 'postgres';
import { describe, expect, it, vi } from 'vitest';
import { sendingNothingOnClosedConnections } from './closed-connection.adapter';
import { isConflictAbort, type TransactionStatement } from './conflict-abort.core';

const CLOSED = new Error('write CONNECTION_CLOSED');
const OUTDATED = Object.assign(new Error('schema has been updated (OC001)'), { code: '40001' });
const ABORTED = Object.assign(new Error('current transaction is aborted'), { code: '25P02' });

type Work = (transaction: FakeTransaction) => unknown;

interface FakeTransaction {
  readonly unsafe: (statement: string) => TransactionStatement<string, string>;
  readonly savepoint: (name: string, work: Work) => Promise<unknown>;
  readonly file: (path: string) => Promise<string>;
}

async function answerOf(statement: PromiseLike<string>): Promise<string> {
  return await statement;
}

async function letEverythingSettle(): Promise<void> {
  await new Promise((resolve) => setImmediate(() => setImmediate(resolve)));
}

function openFakeClient() {
  const sent: string[] = [];
  const endings: ((reason: Error) => void)[] = [];
  let isAborted = false;
  const scope = async (work: Work, ending: string, undoing: string): Promise<unknown> => {
    try {
      const answer = await work(transaction);
      sent.push(ending);
      await letEverythingSettle();
      return answer;
    } catch (error) {
      sent.push(undoing);
      throw error;
    }
  };
  const run = async (statement: string): Promise<string> => {
    sent.push(statement);
    await letEverythingSettle();
    if (isAborted) throw ABORTED;
    if (statement === 'outdated') {
      isAborted = true;
      throw OUTDATED;
    }
    if (statement === 'refused') throw new Error('refused by a rule');
    if (statement === 'closed') {
      setImmediate(() => {
        for (const end of endings) end(CLOSED);
      });
      throw CLOSED;
    }
    return await Promise.resolve(`rows of ${statement}`);
  };
  const transaction: FakeTransaction = {
    file: vi.fn(),
    unsafe: (statement) => {
      const answer = run(statement);
      return Object.assign(answer, {
        values: async () => `${await answer} as values`,
        cancel: () => {
          sent.push(`cancel ${statement}`);
        },
      });
    },
    savepoint: async (_name, work) => await scope(work, 'release', 'rollback to'),
  };
  const begin = async (mode: string, work: Work): Promise<unknown> => {
    sent.push(`begin ${mode}`);
    return await Promise.race([
      scope(work, 'commit', 'rollback'),
      new Promise<never>((_resolve, reject) => {
        endings.push(reject);
      }),
    ]);
  };
  return { client: sendingNothingOnClosedConnections({ begin, options: 'untouched' }), sent };
}

// @FollowsBlueprint test-pure-unit
describe('sendingNothingOnClosedConnections', () => {
  it('commits a transaction that answers, with its mode', async () => {
    const { client, sent } = openFakeClient();

    const answer = client.begin('read only', async ({ unsafe }) => await unsafe('a'));

    await expect(answer).resolves.toBe('rows of a');
    expect(sent).toStrictEqual(['begin read only', 'a', 'commit']);
    expect(client.options).toBe('untouched');
  });

  it('hands the work nothing that would skip the end of the transaction', async () => {
    const { client, sent } = openFakeClient();

    await client.begin('read only', async (transaction) => {
      expect(transaction.file).toBeUndefined();
    });

    expect(sent).toStrictEqual(['begin read only', 'commit']);
  });

  it('hands a statement that is awaited, read as values or cancelled, and nothing else postgres.js offers', async () => {
    const statement = postgres('postgres://nobody@127.0.0.1:1/nothing').unsafe('select 1');
    const offered = new Set([
      ...Object.keys(statement),
      ...Object.getOwnPropertyNames(Object.getPrototypeOf(statement)),
      ...Object.getOwnPropertyNames(Promise.prototype),
    ]);
    const handed: object[] = [];
    const client = sendingNothingOnClosedConnections({
      begin: async (work: (given: { unsafe: () => object }) => unknown) =>
        await work({ unsafe: () => statement }),
    });

    await client.begin(({ unsafe }) => {
      handed.push(unsafe());
    });

    expect([...offered]).toEqual(
      expect.arrayContaining(['cursor', 'readable', 'writable', 'reject']),
    );
    expect(new Set(Reflect.ownKeys(handed[0] ?? {}))).toEqual(
      new Set(['cancel', 'then', 'values']),
    );
  });

  it('answers a statement as values, and cancels one', async () => {
    const { client, sent } = openFakeClient();

    const answer = client.begin('read only', async ({ unsafe }) => {
      const statement = unsafe('a');
      statement.cancel();
      return await statement.values();
    });

    await expect(answer).resolves.toBe('rows of a as values');
    expect(sent).toStrictEqual(['begin read only', 'a', 'cancel a', 'commit']);
  });

  it('refuses a tagged template inside a transaction', async () => {
    const send = vi.fn<(statement: TemplateStringsArray) => unknown>();
    const transaction = Object.assign(send, { unsafe: vi.fn(), savepoint: vi.fn() });
    const client = sendingNothingOnClosedConnections({
      begin: async (work: (given: typeof transaction) => unknown) => await work(transaction),
    });

    await expect(client.begin(async (given) => given`select 1`)).rejects.toThrow(
      'a tagged template skips the end of its transaction, so send it with unsafe',
    );
    expect(send).not.toHaveBeenCalled();
  });

  it('refuses a statement and a nested part of a transaction kept after its commit', async () => {
    const { client, sent } = openFakeClient();
    const kept: FakeTransaction[] = [];
    const sentLater: TransactionStatement<string, string>[] = [];
    await client.begin('read write', async (transaction) => {
      kept.push(transaction);
      sentLater.push(transaction.unsafe('a'));
    });

    const ended = 'this transaction has ended, so it sends nothing';
    expect(() => kept[0]?.unsafe('late')).toThrow(ended);
    await expect(kept[0]?.savepoint('late', async () => await Promise.resolve())).rejects.toThrow(
      ended,
    );
    await expect(Promise.all(sentLater)).rejects.toThrow(ended);
    await expect(
      Promise.all(sentLater.map(async (statement) => await statement.values())),
    ).rejects.toThrow(ended);
    expect(sent).toStrictEqual(['begin read write', 'a', 'commit']);
  });

  it('rolls back a transaction whose statement failed on an open connection', async () => {
    const { client, sent } = openFakeClient();

    await expect(
      client.begin('read write', async ({ unsafe }) => await unsafe('refused')),
    ).rejects.toThrow('refused by a rule');

    expect(sent).toStrictEqual(['begin read write', 'refused', 'rollback']);
  });

  it('rolls back only the nested part that failed', async () => {
    const { client, sent } = openFakeClient();

    await client.begin('read write', async ({ savepoint, unsafe }) => {
      await savepoint('nested', async (nested) => await nested.unsafe('refused')).catch(() => null);
      await unsafe('b');
    });

    expect(sent).toStrictEqual(['begin read write', 'refused', 'rollback to', 'b', 'commit']);
  });

  it.each([
    [
      'is sent again by its author',
      async ({ unsafe }: FakeTransaction) =>
        await answerOf(unsafe('outdated')).catch(async () => await unsafe('again')),
    ],
    [
      'is hidden by another error',
      async ({ unsafe }: FakeTransaction) =>
        await answerOf(unsafe('outdated')).catch(() => {
          throw new Error('game-not-found');
        }),
    ],
    [
      'is swallowed',
      async ({ unsafe }: FakeTransaction) =>
        await answerOf(unsafe('outdated')).catch(() => 'swallowed'),
    ],
    [
      'is swallowed while read as values',
      async ({ unsafe }: FakeTransaction) =>
        await answerOf(unsafe('outdated').values()).catch(() => 'swallowed'),
    ],
    [
      'is swallowed around a nested part',
      async ({ savepoint }: FakeTransaction) =>
        await savepoint('nested', async ({ unsafe }) => await unsafe('outdated')).catch(() => null),
    ],
  ])('rolls back with the first refusal when it %s, and never commits', async (_name, work) => {
    const { client, sent } = openFakeClient();

    await expect(client.begin('read write', work)).rejects.toBe(OUTDATED);

    expect(sent.at(-1)).toBe('rollback');
    expect(sent).not.toContain('commit');
  });

  it('fails a transaction whose refused statement nobody awaited, with an error no retry runs again', async () => {
    const { client } = openFakeClient();

    const running = client.begin('read write', async ({ unsafe }) => {
      void unsafe('outdated');
      await Promise.resolve();
    });

    const failure: unknown = await running.catch((error: unknown) => error);
    expect(failure).toEqual(
      new Error('a statement nobody awaited was refused, so its transaction may have kept nothing'),
    );
    expect(isConflictAbort(failure)).toBe(false);
  });

  it.each([
    ['a statement', async ({ unsafe }: FakeTransaction) => await unsafe('closed')],
    [
      'a nested part',
      async ({ savepoint }: FakeTransaction) =>
        await savepoint('nested', async ({ unsafe }) => await unsafe('closed')),
    ],
    [
      'a statement whose failure is caught',
      async ({ unsafe }: FakeTransaction) => await answerOf(unsafe('closed')).catch(() => 'caught'),
    ],
  ])('sends nothing more once the connection closed during %s', async (_name, work) => {
    const { client, sent } = openFakeClient();

    await expect(client.begin('read write', work)).rejects.toBe(CLOSED);
    await letEverythingSettle();

    expect(sent).toStrictEqual(['begin read write', 'closed']);
  });

  it('refuses a statement the closed transaction sends later, which the next user would run', async () => {
    const { client, sent } = openFakeClient();
    const refused = vi.fn();

    const running = client.begin('read write', async ({ unsafe }) => {
      await answerOf(unsafe('closed')).catch(() => null);
      await letEverythingSettle();
      try {
        await unsafe('later');
      } catch (error) {
        refused(error);
      }
    });
    await expect(running).rejects.toBe(CLOSED);
    await letEverythingSettle();
    await letEverythingSettle();

    expect(refused).toHaveBeenCalledWith(
      new Error('this transaction has ended, so it sends nothing'),
    );
    expect(sent).toStrictEqual(['begin read write', 'closed']);
  });
});
