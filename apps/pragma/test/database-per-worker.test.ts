import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  copyDatabasePerWorker,
  pointAtDatabaseOfWorker,
  recreateLocalSchema,
  requireDatabaseUrl,
} from '@borso/shared/persistence/database/local-schema';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const WORKER_COUNT = 2;
const SUITE = { name: 'probe', maxWorkers: WORKER_COUNT, sequence: { groupOrder: 0 } };
const MIGRATIONS = {
  '0000_songs.sql':
    "CREATE TABLE songs (title text);\n--> statement-breakpoint\nINSERT INTO songs VALUES ('Naima');",
  '0001_artists.sql': 'ALTER TABLE songs ADD COLUMN artist text;',
};

function pointAt(database: string): string {
  const url = new URL(requireDatabaseUrl('pragma'));
  url.pathname = `/${database}`;
  return url.href;
}

async function run(databaseUrl: string, statement: string): Promise<unknown[]> {
  const sql = postgres(databaseUrl, { max: 1, onnotice: () => undefined });
  try {
    return [...(await sql.unsafe(statement))];
  } finally {
    await sql.end();
  }
}

// @FollowsBlueprint test-back-e2e
describe('copyDatabasePerWorker', () => {
  const probe = `probe_of_${process.pid}`;
  const databaseUrl = pointAt(probe);
  const first = pointAtDatabaseOfWorker(databaseUrl, 1);
  const second = pointAtDatabaseOfWorker(databaseUrl, WORKER_COUNT);
  const disk = { app: '' };

  const recreate = async (): Promise<void> => {
    await recreateLocalSchema(
      'pragma',
      pathToFileURL(join(disk.app, 'test', 'setup-postgres.ts')).href,
    );
    await copyDatabasePerWorker('pragma', SUITE);
  };

  beforeAll(async () => {
    disk.app = await mkdtemp(join(tmpdir(), 'migrated-app-'));
    const migrations = join(disk.app, 'api', 'src', 'database', 'migrations');
    await mkdir(migrations, { recursive: true });
    for (const [name, statements] of Object.entries(MIGRATIONS))
      await writeFile(join(migrations, name), statements);
    await run(pointAt('postgres'), `CREATE DATABASE "${probe}"`);
    vi.stubEnv('DATABASE_URL', databaseUrl);
    await recreate();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    for (const url of [first, second, databaseUrl])
      await run(
        pointAt('postgres'),
        `DROP DATABASE IF EXISTS "${new URL(url).pathname.slice(1)}" WITH (FORCE)`,
      );
    await rm(disk.app, { recursive: true });
  });

  it('gives each worker every migration', async () => {
    for (const url of [first, second])
      expect(await run(url, 'SELECT * FROM songs')).toEqual([{ title: 'Naima', artist: null }]);
  });

  it('hides from a worker what another one writes, and starts again clean', async () => {
    await run(first, "INSERT INTO songs VALUES ('Dreams', 'Fleetwood Mac')");
    expect(await run(first, 'SELECT title FROM songs')).toHaveLength(2);
    expect(await run(second, 'SELECT title FROM songs')).toHaveLength(1);

    await recreate();
    expect(await run(first, 'SELECT title FROM songs')).toEqual([{ title: 'Naima' }]);
  });
});
