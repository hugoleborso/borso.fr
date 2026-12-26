import { seedWithStableIds } from '@borso/shared/persistence/database/local-schema';
import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createInstrument } from '../api/src/instruments/instruments.service';
import { seedTodayPractice } from '../api/src/__test/test-seed-edge-cases.service';
import { seedPreviewFixture } from '../api/src/__test/test-seed.service';
import { testDatabase } from './database-utils';
import { setup as applyMigrations } from './setup-postgres';

const FEED_ORIGIN = 'http://localhost:3008';
const INSTRUMENT_A_SCRIPT_ADDS = { name: 'Triangle', family: 'percussive' } as const;
const COUNTED_ID_PREFIX = '00000000-0000-4000-8000-';

const idColumnsSchema = z.array(z.object({ table_name: z.string(), column_name: z.string() }));
const idsSchema = z.array(z.object({ id: z.string().nullable() }));

async function startAndListIds(): Promise<readonly string[]> {
  await applyMigrations();
  await seedWithStableIds('pragma', async () => {
    const now = new Date();
    await seedPreviewFixture(now, FEED_ORIGIN);
    await seedTodayPractice(now);
  });
  await createInstrument(INSTRUMENT_A_SCRIPT_ADDS);
  const columns = idColumnsSchema.parse(
    await testDatabase().execute(sql`
      select table_name, column_name from information_schema.columns
      where table_schema = 'public' and (column_name = 'id' or column_name like '%\\_id')
      order by table_name, column_name`),
  );
  const listed: string[] = [];
  for (const { table_name: table, column_name: column } of columns) {
    const rows = idsSchema.parse(
      await testDatabase().execute(
        sql`select ${sql.identifier(column)}::text as id from ${sql.identifier(table)} order by 1`,
      ),
    );
    listed.push(...rows.map(({ id }) => `${table}.${column} ${String(id)}`));
  }
  return listed;
}

afterAll(applyMigrations);

describe('the local seed', () => {
  it('gives each row the same id at every start, those a script adds after it included, and leaves the application drawing its own', async () => {
    const first = await startAndListIds();
    expect(first.length).toBeGreaterThan(0);
    expect(await startAndListIds()).toEqual(first);
    expect(crypto.randomUUID()).not.toContain(COUNTED_ID_PREFIX);
  });
});
