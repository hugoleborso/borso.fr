import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { buildTestContext, requestJson, TEST_SECRETS } from '../../../test/app-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { seedMemoryInDatabase, writeMemory } from '../../../test/memory-fixture';
import { getDatabase } from '../database/client';
import { decodeJsonColumns, STORED_TABLE_NAMES } from '../memory/memory-changes.core';
import { MAXIMUM_PAGE_BYTES } from '../memory/memory-export.core';
import { MEMORY_TABLES } from '../memory/memory.repository';
import { archiveExport } from './export-archive.adapter';

const LAMBDA_ANSWER_LIMIT_BYTES = 6_291_556;
const LARGE_DOCUMENT = 'é'.repeat(300_000);
const EXPORT_PATH = 'http://localhost/api/agent/export/page';
const AGENT_HEADERS = { authorization: `Bearer ${TEST_SECRETS['agent-token-mac'] ?? ''}` };
const manifestSchema = z.object({ pageKeys: z.array(z.string()), rowCount: z.number() });
const pageSchema = z.object({
  tables: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});

type Rows = Record<string, unknown>[];

function sortRows(rows: Rows): string[] {
  return rows.map((row) => JSON.stringify(row)).toSorted();
}

async function readStoredTables(): Promise<Record<string, string[]>> {
  const stored: Record<string, string[]> = {};
  for (const tableName of STORED_TABLE_NAMES) {
    const rows = await getDatabase().select().from(MEMORY_TABLES[tableName]);
    stored[tableName] = sortRows(rows.map((row) => decodeJsonColumns(tableName, row)));
  }
  return stored;
}

function restoreTables(objects: ReadonlyMap<string, string>, manifestKey: string) {
  const manifest = manifestSchema.parse(JSON.parse(objects.get(manifestKey) ?? ''));
  const restored: Record<string, Rows> = {};
  for (const pageKey of manifest.pageKeys) {
    const page = pageSchema.parse(JSON.parse(objects.get(pageKey) ?? ''));
    for (const [tableName, rows] of Object.entries(page.tables)) {
      restored[tableName] = [...(restored[tableName] ?? []), ...rows];
    }
  }
  return {
    rowCount: manifest.rowCount,
    tables: Object.fromEntries(
      Object.entries(restored).map(([tableName, rows]) => [tableName, sortRows(rows)]),
    ),
  };
}

async function runExportJob() {
  const objects = new Map<string, string>();
  const { app } = buildTestContext();
  const archived = await archiveExport({
    fetcher: async (url, init) => await app.request(url, { ...init, headers: AGENT_HEADERS }),
    readParameter: async () => await Promise.resolve(TEST_SECRETS['agent-token-mac']),
    storeObject: async (_bucket, key, body) => {
      objects.set(key, body);
      await Promise.resolve();
    },
    environment: { EXPORT_BUCKET: 'b', EXPORT_URL: EXPORT_PATH, AGENT_TOKEN_PARAMETER: 'p' },
    remainingMilliseconds: 60_000,
  });
  return { archived, objects };
}

async function writeMemoryLargerThanOneAnswer(): Promise<void> {
  await seedMemoryInDatabase();
  for (let index = 0; index < 12; index += 1) {
    await writeMemory(
      [
        {
          op: 'document.write',
          slug: `etat/grand-${String(index)}`,
          content: `${LARGE_DOCUMENT}${String(index)}`,
        },
      ],
      `grand-${String(index)}`,
    );
  }
  await writeMemory(
    Array.from({ length: 250 }, (_unused, index) => ({
      op: 'todo.add',
      list: 'personal',
      text: `Tâche ${String(index)}`,
    })),
    'taches',
  );
  await writeMemory(
    Array.from({ length: 250 }, (_unused, index) => ({
      op: 'alias.add',
      slug: 'second-brain/personnes/alice-martin',
      kind: index % 2 === 0 ? 'alias' : 'email',
      value: `alias ${String(Math.floor(index / 2))}`,
    })),
    'alias',
  );
  await writeMemory(
    [
      {
        op: 'source.add',
        slug: 'sources/2026/10/04/appel',
        content: 'Appel',
        metadata: { encodage: 'base64' },
      },
      {
        op: 'citation.add',
        slug: 'second-brain/personnes/alice-martin',
        sourceRef: 'sources/2026/10/04/appel',
      },
    ],
    'source',
  );
}

// @FollowsBlueprint test-back-e2e
describe('the weekly export (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('gives back every row of a memory larger than one Lambda answer, no answer near the limit', async () => {
    await writeMemoryLargerThanOneAnswer();
    const { archived, objects } = await runExportJob();

    const pageBytes = [...objects.values()].map((body) => Buffer.byteLength(body));
    expect(pageBytes.reduce((total, bytes) => total + bytes, 0)).toBeGreaterThan(
      LAMBDA_ANSWER_LIMIT_BYTES,
    );
    expect(Math.max(...pageBytes)).toBeLessThan(MAXIMUM_PAGE_BYTES * 1.1);

    const stored = await readStoredTables();
    const restored = restoreTables(objects, archived.manifestKey);
    expect(Object.keys(stored).filter((tableName) => stored[tableName]?.length === 0)).toEqual([]);
    expect(restored.tables).toEqual(stored);
    expect(restored.rowCount).toBe(Object.values(stored).flat().length);
  });

  it('gives back an empty memory as every table without a row', async () => {
    const { archived, objects } = await runExportJob();
    expect(restoreTables(objects, archived.manifestKey)).toEqual({
      rowCount: 0,
      tables: Object.fromEntries(STORED_TABLE_NAMES.map((tableName) => [tableName, []])),
    });
  });

  it('refuses the whole export in one answer once it no longer fits, and says where to read it', async () => {
    await writeMemoryLargerThanOneAnswer();
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/agent/export', { headers: AGENT_HEADERS });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'export trop grand pour une seule réponse : lis /api/agent/export/page',
    });
  });

  it('compresses a page for a caller that accepts it', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/agent/export/page', {
      headers: { ...AGENT_HEADERS, 'accept-encoding': 'gzip' },
    });
    expect(response.headers.get('Content-Encoding')).toBe('gzip');
  });

  it.each([
    '["passkey"]',
    '["memory_event","e1"]',
    '["memory_focus_item","abc"]',
    '["memory_focus_item",3000000000]',
    '["memory_alias","a"]',
    String.raw`["memory_entity","\u0000"]`,
  ])('refuses a cursor it did not write: %s', async (cursor) => {
    const { app } = buildTestContext();
    const response = await requestJson(
      app,
      `/api/agent/export/page?${new URLSearchParams({ after: cursor }).toString()}`,
      { headers: AGENT_HEADERS },
    );
    expect(response.status).toBe(400);
  });
});
