import { rankImprovements } from '@domain/improvement.core';
import type { z } from 'zod';
import { resolveReference } from '../mcp/mcp.service';
import { type ImprovementToolView, projectImprovementForTool } from './improvement-tool.core';
import type { DeletionOutcome } from '../helpers/persistence/deletion.core';
import { readTally, summariseVotes } from './improvements.core';
import {
  type ImprovementPersistedShape,
  type ImprovementRow,
  deleteImprovement,
  deleteVote,
  didUpsertVote,
  findImprovementById,
  insertImprovement,
  listImprovements,
  listVotes,
  listVotesForImprovement,
  updateImprovement,
} from './improvements.repository';
import type { improvementCreateSchema, improvementUpdateSchema } from './improvements.schema';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

type ImprovementCreateInput = z.infer<typeof improvementCreateSchema>;
type ImprovementUpdateInput = z.infer<typeof improvementUpdateSchema>;

export interface ImprovementView extends ImprovementRow {
  voteCount: number;
  votedByViewer: boolean;
}

function valuesFromUpdate(input: ImprovementUpdateInput): ImprovementPersistedShape {
  const out: ImprovementPersistedShape = {};
  if (input.title !== undefined) out.title = input.title;
  if (input.details !== undefined) out.details = input.details;
  if (input.status !== undefined) out.status = input.status;
  if (input.kind !== undefined) out.kind = input.kind;
  return out;
}

export async function getImprovementsRanked(viewerMemberId: string): Promise<ImprovementView[]> {
  const [rows, votes] = await Promise.all([listImprovements(), listVotes()]);
  const tallies = summariseVotes(votes, viewerMemberId);
  addWideEventFields({ 'improvement.listed': rows.length, 'improvement.votes': votes.length });
  return rankImprovements(rows.map((row) => ({ ...row, ...readTally(tallies, row.id) })));
}

export async function createImprovement(
  input: ImprovementCreateInput,
  authorMemberId: string,
  now: Date,
): Promise<ImprovementView> {
  const { row, isNew } = await insertImprovement({
    id: input.id,
    title: input.title,
    details: input.details,
    status: input.status,
    kind: input.kind,
    authorMemberId,
    createdAt: now,
  });
  addWideEventFields({ 'improvement.id': row.id, 'improvement.kind': row.kind });
  if (!isNew) return await withTally(row, authorMemberId);
  return { ...row, voteCount: 0, votedByViewer: false };
}

// @FollowsBlueprint service-crud-update
export async function patchImprovement(
  id: string,
  input: ImprovementUpdateInput,
  viewerMemberId: string,
): Promise<
  { kind: 'ok'; improvement: ImprovementView } | { kind: 'empty' } | { kind: 'not-found' }
> {
  const updates = valuesFromUpdate(input);
  addWideEventFields({ 'improvement.id': id, 'improvement.changed': Object.keys(updates) });
  if (Object.keys(updates).length === 0) return { kind: 'empty' };
  const row = await updateImprovement(id, updates, input.seen);
  if (row === null) return { kind: 'not-found' };
  return { kind: 'ok', improvement: await withTally(row, viewerMemberId) };
}

export async function removeImprovement(id: string): Promise<DeletionOutcome> {
  addWideEventFields({ 'improvement.id': id });
  return await deleteImprovement(id);
}

async function withTally(row: ImprovementRow, viewerMemberId: string): Promise<ImprovementView> {
  const votes = await listVotesForImprovement(row.id);
  addWideEventFields({ 'improvement.id': row.id, 'improvement.votes': votes.length });
  return { ...row, ...readTally(summariseVotes(votes, viewerMemberId), row.id) };
}

export async function castVote(
  improvementId: string,
  memberId: string,
  now: Date,
): Promise<ImprovementView | null> {
  const row = await findImprovementById(improvementId);
  if (row === null) return null;
  if (!(await didUpsertVote(improvementId, memberId, now))) return null;
  return await withTally(row, memberId);
}

export async function withdrawVote(
  improvementId: string,
  memberId: string,
): Promise<ImprovementView | null> {
  const row = await findImprovementById(improvementId);
  if (row === null) return null;
  await deleteVote(improvementId, memberId);
  return await withTally(row, memberId);
}

export async function getImprovementsForTool(
  viewerMemberId: string,
): Promise<ImprovementToolView[]> {
  return (await getImprovementsRanked(viewerMemberId)).map(projectImprovementForTool);
}

export async function resolveImprovementId(reference: string): Promise<string> {
  return await resolveReference('improvement', reference, async () =>
    (await listImprovements()).map((row) => ({ id: row.id, label: row.title })),
  );
}

export { confirmUpdate, defineDeletion, defineTool, parseToolFields } from '../mcp/mcp.service';
