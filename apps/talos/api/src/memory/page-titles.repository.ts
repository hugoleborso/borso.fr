import { and, eq, inArray, isNull, or, type SQL, sql } from 'drizzle-orm';
import { type PgColumn, unionAll } from 'drizzle-orm/pg-core';
import { getDatabase } from '../database/client';
import {
  memoryCommitmentTable,
  memoryDocumentTable,
  memoryDraftTable,
  memoryJournalEntryTable,
  memoryProposalTable,
} from './memory-records.schema';
import { memoryEntityTable, memorySourceTable } from './memory.schema';
import type { PageHead } from './page-titles.core';

const HEAD_LENGTH = 4000;

function selectHead(slug: PgColumn, title: PgColumn | null, text: PgColumn) {
  return {
    slug: sql<string>`${slug}`.as('slug'),
    title: (title === null ? sql<string | null>`null::text` : sql<string | null>`${title}`).as(
      'title',
    ),
    head: sql<string>`left(${text}, ${sql.raw(String(HEAD_LENGTH))})`.as('head'),
  };
}

// @FollowsBlueprint repository-query
export async function listPageHeads(slugs: readonly string[]): Promise<PageHead[]> {
  if (slugs.length === 0) return [];
  const database = getDatabase();
  const matchSlugs = (slug: PgColumn): SQL => inArray(slug, [...slugs]);
  const entity = memoryEntityTable;
  const commitment = memoryCommitmentTable;
  const proposal = memoryProposalTable;
  const draft = memoryDraftTable;
  const source = memorySourceTable;
  const journal = memoryJournalEntryTable;
  const document = memoryDocumentTable;
  return await unionAll(
    database
      .select(selectHead(entity.slug, entity.title, entity.body))
      .from(entity)
      .where(matchSlugs(entity.slug)),
    database
      .select(selectHead(commitment.slug, commitment.action, commitment.body))
      .from(commitment)
      .where(matchSlugs(commitment.slug)),
    database
      .select(selectHead(proposal.slug, proposal.title, proposal.body))
      .from(proposal)
      .where(matchSlugs(proposal.slug)),
    database
      .select(selectHead(draft.slug, draft.subject, draft.body))
      .from(draft)
      .where(and(matchSlugs(draft.slug), or(isNull(draft.removed), eq(draft.removed, false)))),
    database
      .select(selectHead(source.slug, source.title, source.content))
      .from(source)
      .where(matchSlugs(source.slug)),
    database
      .select(selectHead(journal.slug, null, journal.content))
      .from(journal)
      .where(matchSlugs(journal.slug)),
    database
      .select(selectHead(document.slug, null, document.content))
      .from(document)
      .where(matchSlugs(document.slug)),
  );
}
