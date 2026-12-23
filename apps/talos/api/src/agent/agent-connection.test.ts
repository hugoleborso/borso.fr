import { EventEmitter, once } from 'node:events';
import { connect, createServer, type Server, type Socket } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { requestJson, TEST_SECRETS } from '../../../test/app-utils';
import { createApp } from '../app';
import { useSecretReader } from '../helpers/secrets/secrets.setup';

const HEADERS = { authorization: `Bearer ${TEST_SECRETS['agent-token-mac'] ?? ''}` };
const DELAY_MILLISECONDS = 40;
const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
const traffic = { connections: 0, waits: 0, isDatabaseNext: false };

function relayLate(source: Socket, target: Socket, onArrival: () => void): void {
  source.on('data', (bytes) => {
    setTimeout(() => {
      onArrival();
      target.write(bytes);
    }, DELAY_MILLISECONDS);
  });
  source.on('close', () => target.destroy());
  source.on('error', () => target.destroy());
}

function startSlowDatabase(): Server {
  return createServer((client) => {
    traffic.connections += 1;
    const database = connect(Number(databaseUrl.port), databaseUrl.hostname);
    client.on('data', () => {
      if (!traffic.isDatabaseNext) traffic.waits += 1;
      traffic.isDatabaseNext = true;
    });
    relayLate(client, database, () => undefined);
    relayLate(database, client, () => {
      traffic.isDatabaseNext = false;
    });
  });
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

// @FollowsBlueprint test-back-e2e
describe('the context read by a container (back-e2e)', () => {
  const slowDatabase = startSlowDatabase();

  beforeAll(async () => {
    slowDatabase.listen(0, '127.0.0.1');
    await once(slowDatabase, 'listening');
    const { port } = z.object({ port: z.number() }).parse(slowDatabase.address());
    const slowUrl = new URL(databaseUrl);
    slowUrl.host = `127.0.0.1:${String(port)}`;
    vi.stubEnv('DATABASE_URL', slowUrl.href);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    slowDatabase.close();
  });

  it('opens its connection while the token is still being read, then waits once for the context where it waited five times', async () => {
    const releaseSecrets = holdSecretReads();
    const pending = requestContext();
    await vi.waitFor(() => {
      expect(traffic).toEqual({ connections: 1, waits: 2, isDatabaseNext: false });
    }, 5_000);
    releaseSecrets();

    expect((await pending).status).toBe(200);
    expect(traffic.connections).toBe(1);
    expect(traffic.waits - 2).toBe(1);
  });

  it('waits once for the context on a container already connected, where it waited twice', async () => {
    await requestContext();
    const waitsBefore = traffic.waits;

    expect((await requestContext()).status).toBe(200);
    expect(traffic.connections).toBe(1);
    expect(traffic.waits - waitsBefore).toBe(1);
  });
});
