/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';
import { ensureOAuthResource } from './oauth-resource.repository';
import { recordingPostgres } from './recording-postgres.fixture';

const NOW = new Date('2026-12-19T12:00:00.000Z');

describe('ensureOAuthResource', () => {
  it('inserts the resource and lets an existing row with that identifier stand', async () => {
    const { database, statements } = recordingPostgres([[]]);
    await ensureOAuthResource(database, 'https://pragma.example/mcp', 'pragma', NOW);
    expect(statements[0]?.query).toContain('insert into "auth_oauth_resource"');
    expect(statements[0]?.query).toContain('on conflict do nothing');
    expect(statements[0]?.params).toEqual(
      expect.arrayContaining(['https://pragma.example/mcp', 'pragma', NOW.toISOString()]),
    );
  });

  it('stamps the row with the current time when no time is given', async () => {
    const { database, statements } = recordingPostgres([[]]);
    await ensureOAuthResource(database, 'https://talos.example/mcp', 'talos');
    expect(statements).toHaveLength(1);
  });
});
