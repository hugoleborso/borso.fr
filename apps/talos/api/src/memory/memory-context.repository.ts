import { asc, desc, inArray, like, type SQL, sql, type SQLWrapper } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import { type ContextRows, contextRowsSchema } from './memory-context.core';
import {
  memoryCommitmentTable,
  memoryDocumentTable,
  memoryEventTable,
  memoryFocusItemTable,
  memoryStateTable,
  memoryTodoTable,
} from './memory-records.schema';
import { memoryEntityTable } from './memory.schema';

export interface ContextRowsWanted {
  readonly documentPrefix: string;
  readonly stateKeys: readonly string[];
  readonly eventCount: number;
}

function gatherRows(rows: SQLWrapper): SQL {
  return sql`(select coalesce(json_agg(gathered), '[]') from ${rows} gathered)`;
}

// @FollowsBlueprint repository-query
export async function readContextRows(wanted: ContextRowsWanted): Promise<ContextRows> {
  const database = getDatabase();
  const preferences = database
    .select({ slug: memoryDocumentTable.slug, content: memoryDocumentTable.content })
    .from(memoryDocumentTable)
    .where(like(memoryDocumentTable.slug, `${wanted.documentPrefix}%`))
    .orderBy(asc(memoryDocumentTable.slug));
  const focus = database
    .select({
      title: memoryFocusItemTable.title,
      why: memoryFocusItemTable.why,
      horizon: memoryFocusItemTable.horizon,
    })
    .from(memoryFocusItemTable)
    .orderBy(asc(memoryFocusItemTable.rank));
  const todos = database
    .select({
      list: memoryTodoTable.list,
      text: memoryTodoTable.text,
      done: memoryTodoTable.done,
      removed: memoryTodoTable.removed,
      dueDate: sql`${memoryTodoTable.dueDate}`.as('dueDate'),
    })
    .from(memoryTodoTable)
    .orderBy(asc(memoryTodoTable.list), asc(memoryTodoTable.position));
  const commitments = database
    .select({
      slug: memoryCommitmentTable.slug,
      status: memoryCommitmentTable.status,
      action: memoryCommitmentTable.action,
      due: memoryCommitmentTable.due,
    })
    .from(memoryCommitmentTable)
    .orderBy(asc(memoryCommitmentTable.slug));
  const states = database
    .select({ key: memoryStateTable.key, value: memoryStateTable.value })
    .from(memoryStateTable)
    .where(inArray(memoryStateTable.key, [...wanted.stateKeys]));
  const entities = database
    .select({
      slug: memoryEntityTable.slug,
      kind: memoryEntityTable.kind,
      title: memoryEntityTable.title,
      summary: memoryEntityTable.summary,
      closeness: memoryEntityTable.closeness,
      archived: memoryEntityTable.archived,
    })
    .from(memoryEntityTable)
    .orderBy(asc(memoryEntityTable.slug));
  const events = database
    .select({
      occurredAt: sql`${memoryEventTable.occurredAt}`.as('occurredAt'),
      actor: memoryEventTable.actor,
      operation: memoryEventTable.operation,
      objectId: sql`${memoryEventTable.objectId}`.as('objectId'),
      summary: memoryEventTable.summary,
    })
    .from(memoryEventTable)
    .orderBy(desc(memoryEventTable.occurredAt), desc(memoryEventTable.id))
    .limit(wanted.eventCount);
  const rows = await database.execute(
    sql`select
      ${gatherRows(preferences)} as preferences,
      ${gatherRows(focus)} as focus,
      ${gatherRows(todos)} as todos,
      ${gatherRows(commitments)} as commitments,
      ${gatherRows(states)} as states,
      ${gatherRows(entities)} as entities,
      ${gatherRows(events)} as events`.inlineParams(),
  );
  return contextRowsSchema.parse(rows[0]);
}
