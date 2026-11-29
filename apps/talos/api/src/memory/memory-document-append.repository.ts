import { sql } from 'drizzle-orm';
import { memoryDocumentTable } from './memory-records.schema';
import type { MemoryExecutor } from './memory.repository';

export interface AppendedLine {
  readonly slug: string;
  readonly line: string;
  readonly now: Date;
}

const APPENDED_CONTENT_TYPE = 'markdown';

// @FollowsBlueprint repository-atomic-counter
export async function appendDocumentLine(
  executor: MemoryExecutor,
  appended: AppendedLine,
): Promise<void> {
  const storedContent = memoryDocumentTable.content;
  const separator = sql`CASE WHEN ${storedContent} = '' OR ${storedContent} LIKE E'%\\n' THEN '' ELSE E'\\n' END`;
  await executor
    .insert(memoryDocumentTable)
    .values({
      slug: appended.slug,
      content: sql`${appended.line} || E'\\n'`,
      contentType: APPENDED_CONTENT_TYPE,
      updatedAt: appended.now,
    })
    .onConflictDoUpdate({
      target: memoryDocumentTable.slug,
      set: {
        content: sql`${storedContent} || ${separator} || excluded.content`,
        updatedAt: sql`excluded.updated_at`,
      },
    });
}
