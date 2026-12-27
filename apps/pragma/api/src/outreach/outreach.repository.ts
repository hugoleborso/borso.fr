import { eq, sql } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import {
  refuseUnseenChange,
  type SeenValues,
} from '@borso/shared/persistence/database/seen-change';

import { OUTREACH_TEMPLATE_ROW_ID, outreachTemplateTable } from './outreach.schema';

const PROJECTION = { body: outreachTemplateTable.body } as const;

export async function findOutreachTemplateBody(): Promise<string | null> {
  const database = getDatabase();
  const rows = await database
    .select(PROJECTION)
    .from(outreachTemplateTable)
    .where(eq(outreachTemplateTable.id, OUTREACH_TEMPLATE_ROW_ID))
    .limit(1);
  return rows[0]?.body ?? null;
}

export async function upsertOutreachTemplateBody(body: string, seen?: SeenValues): Promise<string> {
  return await getDatabase().transaction(async (transaction) => {
    const claimStored = async () =>
      await transaction
        .update(outreachTemplateTable)
        .set({ body: sql`${outreachTemplateTable.body}` })
        .where(eq(outreachTemplateTable.id, OUTREACH_TEMPLATE_ROW_ID))
        .returning(PROJECTION);
    const values = { id: OUTREACH_TEMPLATE_ROW_ID, body };
    let [stored] = await claimStored();
    if (stored === undefined) {
      refuseUnseenChange(seen, { body }, { body: null });
      const [first] = await transaction
        .insert(outreachTemplateTable)
        .values(values)
        .onConflictDoNothing()
        .returning(PROJECTION);
      if (first !== undefined) return first.body;
      [stored] = await claimStored();
    }
    refuseUnseenChange(seen, { body }, stored ?? { body: null });
    const [row] = await transaction
      .insert(outreachTemplateTable)
      .values(values)
      .onConflictDoUpdate({ target: outreachTemplateTable.id, set: { body } })
      .returning(PROJECTION);
    if (row === undefined) throw new Error('upsert returned no row');
    return row.body;
  });
}
