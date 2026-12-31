import { describe, expect, it, vi } from 'vitest';
import { sendingNothingOnClosedConnections } from './closed-connection.adapter';

const CLOSED = new Error('write CONNECTION_CLOSED');

type Work = (transaction: FakeTransaction) => unknown;

interface FakeTransaction {
  readonly unsafe: (statement: string) => Promise<string>;
  readonly savepoint: (name: string, work: Work) => Promise<unknown>;
  readonly name: string;
}

async function letEverythingSettle(): Promise<void> {
  await new Promise((resolve) => setImmediate(() => setImmediate(resolve)));
}

function openFakeClient() {
  const sent: string[] = [];
  const endings: ((reason: Error) => void)[] = [];
  const scope = async (work: Work, ending: string, undoing: string): Promise<unknown> => {
    try {
      const answer = await work(transaction);
      sent.push(ending);
      return answer;
    } catch (error) {
      sent.push(undoing);
      throw error;
    }
  };
  const transaction: FakeTransaction = {
    name: 'a transaction',
    unsafe: async (statement) => {
      sent.push(statement);
      await letEverythingSettle();
      if (statement === 'refused') throw new Error('refused by a rule');
      if (statement === 'closed') {
        setImmediate(() => {
          for (const end of endings) end(CLOSED);
        });
        throw CLOSED;
      }
      return await Promise.resolve(`rows of ${statement}`);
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
  it('commits a transaction that answers, with its mode and its other members', async () => {
    const { client, sent } = openFakeClient();

    const answer = client.begin('read only', async ({ unsafe, name }) => [name, await unsafe('a')]);

    await expect(answer).resolves.toStrictEqual(['a transaction', 'rows of a']);
    expect(sent).toStrictEqual(['begin read only', 'a', 'commit']);
    expect(client.options).toBe('untouched');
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
    ['a statement', async ({ unsafe }: FakeTransaction) => await unsafe('closed')],
    [
      'a nested part',
      async ({ savepoint }: FakeTransaction) =>
        await savepoint('nested', async ({ unsafe }) => await unsafe('closed')),
    ],
    [
      'a statement whose failure is caught',
      async ({ unsafe }: FakeTransaction) => await unsafe('closed').catch(() => 'caught'),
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
      await unsafe('closed').catch(() => null);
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
