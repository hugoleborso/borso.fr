import { EventEmitter, once } from 'node:events';
import { connect, createServer, type Server, type Socket } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { requestJson, TEST_SECRETS } from '../../../test/app-utils';
import { createApp } from '../app';
import { useSecretReader } from '../helpers/secrets/secrets.setup';

const HEADERS = { authorization: `Bearer ${TEST_SECRETS['agent-token-mac'] ?? ''}` };
const DELAY_MILLISECONDS = 40;
const ANSWER_MILLISECONDS = 5_000;
const READY_FOR_QUERY = Buffer.from('Z\0\0\0\u0005I', 'latin1');
const databaseUrl = new URL(process.env.DATABASE_URL ?? '');

interface RelayedConnection {
  readonly client: Socket;
  isOpen: boolean;
  waits: number;
  isDatabaseNext: boolean;
}

const relay: { connections: RelayedConnection[]; isCutAtNextRead: boolean } = {
  connections: [],
  isCutAtNextRead: false,
};
const escapedErrors: unknown[] = [];
const recordEscapedError = (error: unknown) => {
  escapedErrors.push(error);
};

function cutEveryConnection(): void {
  relay.isCutAtNextRead = false;
  for (const { client } of relay.connections) client.destroy();
}

function relayLate(source: Socket, target: Socket, onArrival: (bytes: Buffer) => void): void {
  source.on('data', (bytes: Buffer) => {
    setTimeout(() => {
      onArrival(bytes);
      if (target.writable) target.write(bytes);
    }, DELAY_MILLISECONDS);
  });
  source.on('close', () => target.destroy());
  source.on('error', () => target.destroy());
}

function isReadyForQuery(bytes: Buffer): boolean {
  return bytes.subarray(-READY_FOR_QUERY.length).equals(READY_FOR_QUERY);
}

function startSlowDatabase(): Server {
  return createServer((client) => {
    const connection = { client, isOpen: false, waits: 0, isDatabaseNext: false };
    relay.connections.push(connection);
    const database = connect(Number(databaseUrl.port), databaseUrl.hostname);
    client.on('data', () => {
      if (!connection.isDatabaseNext) connection.waits += 1;
      connection.isDatabaseNext = true;
      if (relay.isCutAtNextRead) cutEveryConnection();
    });
    relayLate(client, database, () => undefined);
    relayLate(database, client, (bytes) => {
      if (!connection.isOpen && isReadyForQuery(bytes)) {
        connection.isOpen = true;
        connection.waits = 1;
      }
      connection.isDatabaseNext = false;
    });
  });
}

function countLongestWaits(waitsBefore: readonly number[]): number {
  return Math.max(
    ...relay.connections.map(({ waits }, index) => waits - (waitsBefore[index] ?? 0)),
  );
}

function holdSecretReads(): () => void {
  const gate = new EventEmitter();
  const opened = once(gate, 'open');
  useSecretReader(async (name) => {
    await opened;
    return TEST_SECRETS[name];
  });
  return () => {
    gate.emit('open');
  };
}

async function requestContext(): Promise<Response> {
  return await requestJson(createApp(), '/api/agent/context', { headers: HEADERS });
}

async function readStatusInTime(): Promise<number | 'no answer'> {
  return await Promise.race([
    requestContext().then((response) => response.status),
    new Promise<'no answer'>((resolve) => {
      setTimeout(() => {
        resolve('no answer');
      }, ANSWER_MILLISECONDS);
    }),
  ]);
}

async function readStatusesInTime(count: number): Promise<(number | 'no answer')[]> {
  const statuses: (number | 'no answer')[] = [];
  for (let index = 0; index < count; index += 1) statuses.push(await readStatusInTime());
  return statuses;
}

// @FollowsBlueprint test-back-e2e
describe('the context read by a container (back-e2e)', () => {
  const slowDatabase = startSlowDatabase();

  beforeAll(async () => {
    useSecretReader(async (name) => await Promise.resolve(TEST_SECRETS[name]));
    process.on('uncaughtException', recordEscapedError);
    process.on('unhandledRejection', recordEscapedError);
    slowDatabase.listen(0, '127.0.0.1');
    await once(slowDatabase, 'listening');
    const { port } = z.object({ port: z.number() }).parse(slowDatabase.address());
    const slowUrl = new URL(databaseUrl);
    slowUrl.host = `127.0.0.1:${String(port)}`;
    vi.stubEnv('DATABASE_URL', slowUrl.href);
  });

  afterAll(() => {
    process.off('uncaughtException', recordEscapedError);
    process.off('unhandledRejection', recordEscapedError);
    vi.unstubAllEnvs();
    slowDatabase.close();
  });

  it('opens a connection while the token is still being read, then waits once for the context where it waited five times', async () => {
    const releaseSecrets = holdSecretReads();
    const pending = requestContext();
    await vi.waitFor(() => {
      expect(relay.connections).toMatchObject([{ isOpen: true, waits: 2, isDatabaseNext: false }]);
    }, 5_000);
    releaseSecrets();

    expect((await pending).status).toBe(200);
    expect(relay.connections).toHaveLength(1);
    expect(countLongestWaits([2])).toBe(1);
  });

  it('waits once for the context on a container already connected, where it waited twice', async () => {
    await requestContext();
    const waitsBefore = relay.connections.map(({ waits }) => waits);

    expect((await requestContext()).status).toBe(200);
    expect(relay.connections).toHaveLength(waitsBefore.length);
    expect(countLongestWaits(waitsBefore)).toBe(1);
  });

  it('answers again after the database closed its connections between two requests', async () => {
    await requestContext();
    cutEveryConnection();

    const statuses = await readStatusesInTime(5);
    expect(statuses.slice(1)).toEqual([200, 200, 200, 200]);
    expect(escapedErrors).toEqual([]);
  }, 60_000);

  it('answers again after the database closed its connections during a read', async () => {
    await requestContext();
    relay.isCutAtNextRead = true;

    const statuses = await readStatusesInTime(5);
    expect(statuses[0]).toBe(500);
    expect(statuses.slice(1)).toEqual([200, 200, 200, 200]);
    expect(escapedErrors).toEqual([]);
  }, 60_000);
});
