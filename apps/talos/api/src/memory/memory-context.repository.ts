import { asc, desc, inArray, like, sql } from 'drizzle-orm';
import { getDatabase } from '../database/client';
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

// @FollowsBlueprint repository-query
export async function readContextRows(wanted: ContextRowsWanted) {
  return await getDatabase().transaction(async (transaction) => {
    const [preferences, focus, todos, commitments, states, entities, events] = await Promise.all([
      transaction
        .select({ slug: memoryDocumentTable.slug, content: memoryDocumentTable.content })
        .from(memoryDocumentTable)
        .where(like(memoryDocumentTable.slug, `${wanted.documentPrefix}%`).inlineParams())
        .orderBy(asc(memoryDocumentTable.slug)),
      transaction.select().from(memoryFocusItemTable).orderBy(asc(memoryFocusItemTable.rank)),
      transaction
        .select()
        .from(memoryTodoTable)
        .orderBy(asc(memoryTodoTable.list), asc(memoryTodoTable.position)),
      transaction
        .select({
          slug: memoryCommitmentTable.slug,
          status: memoryCommitmentTable.status,
          action: memoryCommitmentTable.action,
          due: memoryCommitmentTable.due,
        })
        .from(memoryCommitmentTable)
        .orderBy(asc(memoryCommitmentTable.slug)),
      transaction
        .select({ key: memoryStateTable.key, value: memoryStateTable.value })
        .from(memoryStateTable)
        .where(inArray(memoryStateTable.key, [...wanted.stateKeys]).inlineParams()),
      transaction
        .select({
          slug: memoryEntityTable.slug,
          kind: memoryEntityTable.kind,
          title: memoryEntityTable.title,
          summary: memoryEntityTable.summary,
          closeness: memoryEntityTable.closeness,
          archived: memoryEntityTable.archived,
        })
        .from(memoryEntityTable)
        .orderBy(asc(memoryEntityTable.slug)),
      transaction
        .select({
          occurredAt: memoryEventTable.occurredAt,
          actor: memoryEventTable.actor,
          operation: memoryEventTable.operation,
          objectId: memoryEventTable.objectId,
          summary: memoryEventTable.summary,
        })
        .from(memoryEventTable)
        .orderBy(
          sql`${desc(memoryEventTable.occurredAt)} limit ${wanted.eventCount}`.inlineParams(),
        ),
    ]);
    return { preferences, focus, todos, commitments, states, events, entities };
  });
}
