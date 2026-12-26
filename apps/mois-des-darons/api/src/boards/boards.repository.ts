import { and, desc, eq, isNull, ne, or } from 'drizzle-orm';
import type { BoardContent, VersionOutcome } from '@domain/board.types';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { authUserTable, boardTable, boardVersionTable } from '../database/schema';
import type { StoredBoard, StoredVersion } from './board-view.core';
import { boardContentSchema } from './boards.schema';

export interface NewBoard {
  readonly id: string;
  readonly authorId: string;
  readonly draft: BoardContent;
  readonly createdAt: Date;
}

export interface NewVersion {
  readonly id: string;
  readonly boardId: string;
  readonly content: BoardContent;
  readonly submittedAt: Date;
}

export interface VersionDecision {
  readonly outcome: Exclude<VersionOutcome, 'replaced'>;
  readonly decidedAt: Date;
  readonly decidedBy: string;
}

function parseJson(stored: string): unknown {
  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
}

// @FollowsBlueprint repository-json-column
function decodeContent(stored: string): BoardContent | null {
  return boardContentSchema.safeParse(parseJson(stored)).data ?? null;
}

function encodeContent(content: BoardContent): string {
  return JSON.stringify(content);
}

function selectBoardsWithAuthor() {
  return getDatabase()
    .select({
      id: boardTable.id,
      authorId: boardTable.authorId,
      authorPseudo: authUserTable.name,
      draft: boardTable.draft,
    })
    .from(boardTable)
    .innerJoin(authUserTable, eq(authUserTable.id, boardTable.authorId));
}

function selectStandingVersions() {
  return getDatabase()
    .select({
      id: boardVersionTable.id,
      boardId: boardVersionTable.boardId,
      content: boardVersionTable.content,
      submittedAt: boardVersionTable.submittedAt,
      outcome: boardVersionTable.outcome,
    })
    .from(boardVersionTable);
}

const isStanding = or(isNull(boardVersionTable.outcome), ne(boardVersionTable.outcome, 'replaced'));

// @FollowsBlueprint repository-query
export async function listBoardRows(): Promise<StoredBoard[]> {
  const rows = await selectBoardsWithAuthor().orderBy(
    desc(boardTable.createdAt),
    desc(boardTable.id),
  );
  return rows.map((row) => ({ ...row, draft: decodeContent(row.draft) }));
}

export async function findBoardRow(boardId: string): Promise<StoredBoard | null> {
  const [row] = await selectBoardsWithAuthor().where(eq(boardTable.id, boardId));
  return row === undefined ? null : { ...row, draft: decodeContent(row.draft) };
}

export async function listVersionRows(): Promise<StoredVersion[]> {
  const rows = await selectStandingVersions().where(isStanding);
  return rows.map((row) => ({ ...row, content: decodeContent(row.content) }));
}

export async function listVersionRowsOfBoard(boardId: string): Promise<StoredVersion[]> {
  const rows = await selectStandingVersions().where(
    and(eq(boardVersionTable.boardId, boardId), isStanding),
  );
  return rows.map((row) => ({ ...row, content: decodeContent(row.content) }));
}

export async function insertBoard({ draft, createdAt, ...board }: NewBoard): Promise<void> {
  await getDatabase()
    .insert(boardTable)
    .values({ ...board, draft: encodeContent(draft), createdAt, updatedAt: createdAt });
}

export async function didSaveOwnDraft(
  boardId: string,
  authorId: string,
  draft: BoardContent,
  now: Date,
): Promise<boolean> {
  const saved = await getDatabase()
    .update(boardTable)
    .set({ draft: encodeContent(draft), updatedAt: now })
    .where(and(eq(boardTable.id, boardId), eq(boardTable.authorId, authorId)))
    .returning({ id: boardTable.id });
  return saved.length > 0;
}

// @FollowsBlueprint repository-owned-transaction
export async function runBoardTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

export async function lockAuthorId(
  executor: DatabaseExecutor,
  boardId: string,
): Promise<string | null> {
  const [row] = await executor
    .select({ authorId: boardTable.authorId })
    .from(boardTable)
    .where(eq(boardTable.id, boardId))
    .for('update');
  return row?.authorId ?? null;
}

export async function findBoardIdOfVersion(
  executor: DatabaseExecutor,
  versionId: string,
): Promise<string | null> {
  const [row] = await executor
    .select({ boardId: boardVersionTable.boardId })
    .from(boardVersionTable)
    .where(eq(boardVersionTable.id, versionId));
  return row?.boardId ?? null;
}

export async function hasPublishedVersion(
  executor: DatabaseExecutor,
  boardId: string,
): Promise<boolean> {
  const published = await executor
    .select({ id: boardVersionTable.id })
    .from(boardVersionTable)
    .where(and(eq(boardVersionTable.boardId, boardId), eq(boardVersionTable.outcome, 'accepted')));
  return published.length > 0;
}

export async function saveLockedDraft(
  executor: DatabaseExecutor,
  boardId: string,
  draft: BoardContent,
  now: Date,
): Promise<void> {
  await executor
    .update(boardTable)
    .set({ draft: encodeContent(draft), updatedAt: now })
    .where(eq(boardTable.id, boardId));
}

export async function touchBoard(
  executor: DatabaseExecutor,
  boardId: string,
  now: Date,
): Promise<void> {
  await executor.update(boardTable).set({ updatedAt: now }).where(eq(boardTable.id, boardId));
}

export async function insertVersion(
  executor: DatabaseExecutor,
  { content, ...version }: NewVersion,
): Promise<void> {
  await executor.insert(boardVersionTable).values({ ...version, content: encodeContent(content) });
}

export async function replaceWaitingVersions(
  executor: DatabaseExecutor,
  boardId: string,
): Promise<void> {
  await executor
    .update(boardVersionTable)
    .set({ outcome: 'replaced' })
    .where(and(eq(boardVersionTable.boardId, boardId), isNull(boardVersionTable.outcome)));
}

export async function replacePublishedVersions(
  executor: DatabaseExecutor,
  boardId: string,
): Promise<void> {
  await executor
    .update(boardVersionTable)
    .set({ outcome: 'replaced' })
    .where(and(eq(boardVersionTable.boardId, boardId), eq(boardVersionTable.outcome, 'accepted')));
}

// @FollowsBlueprint repository-conditional-claim
export async function hasClaimedVersion(
  executor: DatabaseExecutor,
  versionId: string,
  decision: VersionDecision,
): Promise<boolean> {
  const claimed = await executor
    .update(boardVersionTable)
    .set(decision)
    .where(and(eq(boardVersionTable.id, versionId), isNull(boardVersionTable.outcome)))
    .returning({ id: boardVersionTable.id });
  return claimed.length > 0;
}

export async function deleteBoardRows(executor: DatabaseExecutor, boardId: string): Promise<void> {
  await executor.delete(boardVersionTable).where(eq(boardVersionTable.boardId, boardId));
  await executor.delete(boardTable).where(eq(boardTable.id, boardId));
}
