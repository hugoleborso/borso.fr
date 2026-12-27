import { orderSessionsForListing } from '@domain/session-schedule.core';
import type { z } from 'zod';
import { buildSessionInsertShape } from './sessions.core';
import type { DatabaseExecutor } from '../database/client';
import type { DeletionOutcome } from '../helpers/persistence/deletion.core';
import { notifyBand, type WriteActor } from '../notifications/notifications.service';
import {
  deleteSessionWithCascade,
  didClaimConcertWithin,
  findSessionById,
  insertSessionWithin,
  listSessions,
  runInOneSessionTransaction,
  type SessionRow,
  updateSessionWithin,
} from './sessions.repository';
export {
  didClaimConcertWithin,
  didClaimSessionWithin,
  findSessionById,
  listSessions,
} from './sessions.repository';
export {
  buildSeenUpdate,
  confirmUpdate,
  defineDeletion,
  defineTool,
  pageItems,
  parseToolFields,
} from '../mcp/mcp.service';
import { refuseUnresolvedReference } from '../mcp/mcp.service';
import { isIdentifierReference } from '../helpers/reference/reference.core';
import { readLineupNames, resolveMemberId } from '../instruments/instruments.service';
import {
  matchSessionReference,
  projectSessionForTool,
  type SessionSummary,
  type SessionWindow,
  summarizeSessionsInWindow,
} from './session-tool.core';
import {
  type SessionPersistedUpdate,
  type sessionCreateSchema,
  sessionPersistedUpdateSchema,
  type sessionUpdateSchema,
} from './sessions.schema';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

type SessionCreateInput = z.infer<typeof sessionCreateSchema>;
type SessionUpdateInput = z.infer<typeof sessionUpdateSchema>;

export type SessionCreateOutcome =
  | { kind: 'ok'; session: SessionRow }
  | { kind: 'session-not-found' };

export type SessionWriteOutcome = SessionCreateOutcome | { kind: 'empty' } | { kind: 'not-found' };

function valuesFromUpdate(input: SessionUpdateInput): SessionPersistedUpdate {
  const updates: SessionPersistedUpdate = {};
  if (input.date !== undefined) updates.date = new Date(input.date);
  if ('venue' in input && input.venue !== undefined) updates.venue = input.venue;
  if ('capacity' in input && input.capacity !== undefined) updates.capacity = input.capacity;
  if ('friendsCountPerMember' in input && input.friendsCountPerMember !== undefined) {
    updates.friendsCountPerMember = input.friendsCountPerMember;
  }
  if ('preparedConcertId' in input && input.preparedConcertId !== undefined) {
    updates.preparedConcertId = input.preparedConcertId;
  }
  return sessionPersistedUpdateSchema.parse(updates);
}

async function isPreparedConcertMissingWithin(
  executor: DatabaseExecutor,
  preparedConcertId: string | null | undefined,
): Promise<boolean> {
  if (preparedConcertId === null || preparedConcertId === undefined) return false;
  return !(await didClaimConcertWithin(executor, preparedConcertId));
}

// @FollowsBlueprint service-clock-injected
export async function getSessions(now: Date): Promise<SessionRow[]> {
  const sessions = await listSessions();
  addWideEventFields({ 'session.listed': sessions.length });
  return orderSessionsForListing(sessions, now);
}

async function notifySessionWritten(
  kind: 'session-created' | 'session-changed',
  session: SessionRow,
  actor: WriteActor,
): Promise<void> {
  await notifyBand({
    kind,
    actorMemberId: actor.memberId,
    sessionId: session.id,
    sessionDate: session.date.toISOString(),
  });
}

export async function createSession(
  input: SessionCreateInput,
  actor: WriteActor,
): Promise<SessionCreateOutcome> {
  const values = buildSessionInsertShape(input);
  const preparedConcertId = values.kind === 'practice' ? values.preparedConcertId : null;
  addWideEventFields({ 'session.kind': values.kind });
  const written = await runInOneSessionTransaction(async (executor) => {
    const isConcertMissing = await isPreparedConcertMissingWithin(executor, preparedConcertId);
    return isConcertMissing ? null : await insertSessionWithin(executor, values, input.id);
  });
  if (written === null) return { kind: 'session-not-found' };
  const { row: session, isNew } = written;
  addWideEventFields({ 'session.id': session.id });
  if (isNew) await notifySessionWritten('session-created', session, actor);
  return { kind: 'ok', session };
}

// @FollowsBlueprint service-crud-update
export async function patchSession(
  id: string,
  input: SessionUpdateInput,
  actor: WriteActor,
): Promise<SessionWriteOutcome> {
  const updates = valuesFromUpdate(input);
  addWideEventFields({ 'session.id': id, 'session.changed': Object.keys(updates) });
  if (Object.keys(updates).length === 0) return { kind: 'empty' };
  const outcome = await runInOneSessionTransaction(
    async (executor): Promise<SessionWriteOutcome> => {
      const isConcertMissing = await isPreparedConcertMissingWithin(
        executor,
        updates.preparedConcertId,
      );
      if (isConcertMissing) return { kind: 'session-not-found' };
      const session = await updateSessionWithin(executor, id, updates, input.seen);
      if (session === null) return { kind: 'not-found' };
      return { kind: 'ok', session };
    },
  );
  if (outcome.kind !== 'ok') return outcome;
  await notifySessionWritten('session-changed', outcome.session, actor);
  return outcome;
}

export async function listSessionsForTool(
  window: SessionWindow,
  kind: string | undefined,
  now: Date,
): Promise<SessionSummary[]> {
  return summarizeSessionsInWindow(await getSessions(now), window, kind, now);
}

export async function resolveSessionId(reference: string, now: Date): Promise<string> {
  const isIdentifier = isIdentifierReference(reference);
  if (isIdentifier) return reference;
  const match = matchSessionReference(await getSessions(now), reference, now);
  if (match.kind === 'found') return match.id;
  return refuseUnresolvedReference('session', reference, match);
}

interface NamedFriendsCounts {
  readonly friendsCountPerMember?: Readonly<Record<string, number>> | null | undefined;
}

export async function resolveFriendsCounts<Fields extends NamedFriendsCounts>(
  fields: Fields,
): Promise<Fields> {
  const { friendsCountPerMember: named } = fields;
  if (named === undefined || named === null) return fields;
  const counts = Object.entries(named).map(
    async ([member, count]) => [await resolveMemberId(member), count] as const,
  );
  return { ...fields, friendsCountPerMember: Object.fromEntries(await Promise.all(counts)) };
}

export type SessionToolView = ReturnType<typeof projectSessionForTool>;

export async function readSessionForTool(id: string): Promise<SessionToolView | null> {
  addWideEventFields({ 'session.id': id });
  const [session, names] = await Promise.all([findSessionById(id), readLineupNames()]);
  if (session === null) return null;
  return projectSessionForTool(session, names.members);
}

export async function removeSession(id: string): Promise<DeletionOutcome> {
  addWideEventFields({ 'session.id': id });
  return await deleteSessionWithCascade(id);
}
