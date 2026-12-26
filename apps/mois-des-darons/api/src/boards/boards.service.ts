import { randomUUID } from 'node:crypto';
import type { BoardContent } from '@domain/board.types';
import type { DatabaseExecutor } from '../database/client';
import { assertCompetitionIsOpen } from '../helpers/competition/competition-gate.core';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { reportUnexpectedFailure } from '../helpers/observability/error-reporting.adapter';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { type BoardMember, getMember, listBoardMembers } from '../members/members.service';
import {
  type BoardReader,
  type BoardReading,
  type BoardView,
  projectBoard,
  projectBoardList,
} from './board-view.core';
import {
  deleteBoardRows,
  didSaveOwnDraft,
  findBoardIdOfVersion,
  findBoardRow,
  hasClaimedVersion,
  hasPublishedVersion,
  insertBoard,
  insertVersion,
  listBoardRows,
  listVersionRows,
  listVersionRowsOfBoard,
  lockAuthorId,
  replacePublishedVersions,
  replaceWaitingVersions,
  runBoardTransaction,
  saveLockedDraft,
  touchBoard,
} from './boards.repository';

export { readRequestNow } from '../helpers/clock/request-clock.environment';
export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';

export interface BoardActor {
  readonly memberId: string;
  readonly now: Date;
}

export interface BoardList {
  readonly boards: readonly BoardView[];
  readonly members: readonly BoardMember[];
}

// @FollowsBlueprint named-domain-error
export class UnreadableBoardError extends Error {
  override readonly name = 'UnreadableBoardError';

  constructor(public readonly boardId: string) {
    super(`board ${boardId} no longer reads as valid`);
  }
}

async function getReader(memberId: string): Promise<BoardReader> {
  const { isAdmin } = await getMember(memberId);
  return { memberId, isAdmin };
}

// @FollowsBlueprint service-read-model
export async function getBoardList(memberId: string): Promise<BoardList> {
  const [rows, versions, reader, members] = await Promise.all([
    listBoardRows(),
    listVersionRows(),
    getReader(memberId),
    listBoardMembers(),
  ]);
  const { boards, unreadableIds, conflictingCount } = projectBoardList(rows, versions, reader);
  addWideEventFields({
    'board.listed': boards.length,
    'board.unreadable': unreadableIds.length,
    'board.conflicting_versions': conflictingCount,
  });
  for (const boardId of unreadableIds) reportUnexpectedFailure(new UnreadableBoardError(boardId));
  return { boards, members };
}

async function readBoard(boardId: string, memberId: string): Promise<BoardReading> {
  const [row, versions, reader] = await Promise.all([
    findBoardRow(boardId),
    listVersionRowsOfBoard(boardId),
    getReader(memberId),
  ]);
  if (row === null) throw new CompetitionRefusalError('board-not-found');
  const reading = projectBoard(row, versions, reader);
  if (reading.kind === 'unreadable') throw new UnreadableBoardError(boardId);
  return reading;
}

async function getBoard(boardId: string, memberId: string): Promise<BoardView> {
  const reading = await readBoard(boardId, memberId);
  if (reading.kind !== 'visible') throw new CompetitionRefusalError('board-not-found');
  return reading.board;
}

async function findVisibleBoard(boardId: string, memberId: string): Promise<BoardView | null> {
  const reading = await readBoard(boardId, memberId);
  return reading.kind === 'visible' ? reading.board : null;
}

async function lockOwnBoard(
  executor: DatabaseExecutor,
  boardId: string,
  memberId: string,
): Promise<void> {
  const authorId = await lockAuthorId(executor, boardId);
  if (authorId !== memberId) throw new CompetitionRefusalError('board-not-found');
}

// @FollowsBlueprint service-orchestration
export async function createBoard(content: BoardContent, actor: BoardActor): Promise<BoardView> {
  const id = randomUUID();
  addWideEventFields({ 'board.id': id, 'board.component_count': content.components.length });
  assertCompetitionIsOpen(actor.now);
  await insertBoard({ id, authorId: actor.memberId, draft: content, createdAt: actor.now });
  return await getBoard(id, actor.memberId);
}

export async function saveDraft(
  boardId: string,
  content: BoardContent,
  actor: BoardActor,
): Promise<BoardView> {
  addWideEventFields({ 'board.id': boardId, 'board.component_count': content.components.length });
  assertCompetitionIsOpen(actor.now);
  const isSaved = await didSaveOwnDraft(boardId, actor.memberId, content, actor.now);
  if (!isSaved) throw new CompetitionRefusalError('board-not-found');
  return await getBoard(boardId, actor.memberId);
}

export async function proposeBoard(
  boardId: string,
  content: BoardContent,
  actor: BoardActor,
): Promise<BoardView> {
  const versionId = randomUUID();
  addWideEventFields({
    'board.id': boardId,
    'board.version_id': versionId,
    'board.component_count': content.components.length,
  });
  assertCompetitionIsOpen(actor.now);
  await runBoardTransaction(async (executor) => {
    await lockOwnBoard(executor, boardId, actor.memberId);
    await saveLockedDraft(executor, boardId, content, actor.now);
    await replaceWaitingVersions(executor, boardId);
    await insertVersion(executor, { id: versionId, boardId, content, submittedAt: actor.now });
  });
  recordProductEvent({ event: 'board_proposed' });
  return await getBoard(boardId, actor.memberId);
}

export async function deleteBoard(boardId: string, actor: BoardActor): Promise<void> {
  addWideEventFields({ 'board.id': boardId });
  assertCompetitionIsOpen(actor.now);
  await runBoardTransaction(async (executor) => {
    await lockOwnBoard(executor, boardId, actor.memberId);
    const isPublished = await hasPublishedVersion(executor, boardId);
    if (isPublished) throw new CompetitionRefusalError('board-published');
    await deleteBoardRows(executor, boardId);
  });
}

export async function decideVersion(
  versionId: string,
  isAccepted: boolean,
  actor: BoardActor,
): Promise<BoardView | null> {
  const outcome = isAccepted ? 'accepted' : 'refused';
  addWideEventFields({ 'board.version_id': versionId, 'board.outcome': outcome });
  assertCompetitionIsOpen(actor.now);
  const boardId = await runBoardTransaction(async (executor) => {
    const decidedBoardId = await findBoardIdOfVersion(executor, versionId);
    if (decidedBoardId === null) throw new CompetitionRefusalError('board-version-decided');
    addWideEventFields({ 'board.id': decidedBoardId });
    const authorId = await lockAuthorId(executor, decidedBoardId);
    if (authorId === null) throw new CompetitionRefusalError('board-version-decided');
    if (isAccepted) await replacePublishedVersions(executor, decidedBoardId);
    const isClaimed = await hasClaimedVersion(executor, versionId, {
      outcome,
      decidedAt: actor.now,
      decidedBy: actor.memberId,
    });
    if (!isClaimed) throw new CompetitionRefusalError('board-version-decided');
    await touchBoard(executor, decidedBoardId, actor.now);
    return decidedBoardId;
  });
  recordProductEvent({ event: 'board_decided', outcome });
  return await findVisibleBoard(boardId, actor.memberId);
}
