import { sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { getDatabase } from './client';

// @FollowsBlueprint test-back-e2e
describe('a connection that fetches no array types (back-e2e)', () => {
  it('hands an array type nothing declares back as its text form', async () => {
    const rows = await getDatabase().execute(sql.raw("SELECT ARRAY['::1'::inet] AS answer"));
    expect(rows[0]).toEqual({ answer: '{::1}' });
  });
});
