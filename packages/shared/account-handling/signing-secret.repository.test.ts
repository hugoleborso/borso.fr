/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';
import { recordingPostgres } from './recording-postgres.fixture';
import { claimSigningSecret } from './signing-secret.repository';

const NOW = new Date('2026-12-19T12:00:00.000Z');
const HEX_SECRET_OF_32_BYTES = /^[0-9a-f]{64}$/u;

async function noWait(): Promise<void> {
  await Promise.resolve();
}

function conflictAbort(): Error {
  return Object.assign(new Error('change conflicts with another transaction'), { code: 'OC000' });
}

describe('claimSigningSecret', () => {
  it('writes a fresh 32-byte secret on the first claim and answers it', async () => {
    const { database, statements } = recordingPostgres([[['written-secret']]]);
    expect(await claimSigningSecret(database, NOW, noWait)).toBe('written-secret');
    expect(statements).toHaveLength(1);
    expect(statements[0]?.query).toContain('insert into "auth_signing_secret"');
    expect(statements[0]?.query).toContain('on conflict do nothing');
    expect(statements[0]?.params[0]).toBe(1);
    expect(statements[0]?.params[1]).toMatch(HEX_SECRET_OF_32_BYTES);
  });

  it('answers the secret an earlier claim stored when its own write is refused', async () => {
    const { database, statements } = recordingPostgres([[], [['stored-secret']]]);
    expect(await claimSigningSecret(database, NOW, noWait)).toBe('stored-secret');
    expect(statements[1]?.query).toContain('from "auth_signing_secret"');
    expect(statements[1]?.params).toEqual([1]);
  });

  it('claims again after a write conflict with a concurrent first claim', async () => {
    const { database } = recordingPostgres([conflictAbort(), [], [['stored-secret']]]);
    expect(await claimSigningSecret(database, NOW, noWait)).toBe('stored-secret');
  });

  it('fails loudly when the secret was neither written nor found', async () => {
    const { database } = recordingPostgres([[], []]);
    await expect(claimSigningSecret(database, NOW, noWait)).rejects.toThrow(
      'the signing secret was neither written nor found',
    );
  });

  it('waits on the real clock between attempts when no wait is given', async () => {
    const { database } = recordingPostgres([conflictAbort(), [['written-secret']]]);
    expect(await claimSigningSecret(database)).toBe('written-secret');
  });
});
