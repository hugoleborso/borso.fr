import { seedWithStableIds } from '@borso/shared/persistence/database/local-schema';
import { sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { seedTodayPractice } from '../api/src/__test/test-seed-edge-cases.service';
import { seedPreviewFixture } from '../api/src/__test/test-seed.service';
import { testDatabase } from './database-utils';

const FEED_ORIGIN = 'http://localhost:3008';
const COUNTING_DEFAULT = 'stable_';
const COUNTED_ID_PREFIX = '00000000-0000-4000-8000-';

const idColumnsSchema = z.array(z.object({ table_name: z.string(), column_name: z.string() }));
const idsSchema = z.array(z.object({ id: z.string().nullable() }));

async function seedAndListIds(): Promise<readonly string[]> {
  await seedWithStableIds('pragma', async () => {
    const now = new Date();
    await seedPreviewFixture(now, FEED_ORIGIN);
    await seedTodayPractice(now);
  });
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

describe('the local seed', () => {
  it('gives each row the same id at every start, and leaves the database drawing its own', async () => {
    const first = await seedAndListIds();
    expect(first.length).toBeGreaterThan(0);
    expect(await seedAndListIds()).toEqual(first);
    const defaults = await testDatabase().execute(sql`
      select 1 from information_schema.columns
      where column_default like ${`%${COUNTING_DEFAULT}%`}`);
    expect([...defaults]).toEqual([]);
    expect(crypto.randomUUID()).not.toContain(COUNTED_ID_PREFIX);
  });
});
