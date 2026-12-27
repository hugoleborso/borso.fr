import type { z } from 'zod';
import type { DatabaseExecutor } from '../database/client';
import type { DeletionOutcome } from '../helpers/persistence/deletion.core';

import { notifyBand, type WriteActor } from '../notifications/notifications.service';
import { didClaimSessionWithin } from '../sessions/sessions.service';
import { didClaimSongWithin } from '../songs/songs.service';
import {
  buildSetlistSummaries,
  isSetlistRenamable,
  placeSetlistsInSessions,
  projectSetlist,
  resolveSetlistKind,
  type Setlist,
  type SetlistCatalogueRow,
  type SetlistSummary,
  tallySongsPerSetlist,
} from './setlists.core';
import { nextItemPositionWithin } from './setlist-position.service';
import {
  insertEntryWithin,
  listAllEntries,
  listEntries,
  listEntriesOfSetlists,
  listEntryOwners,
  type SetlistEntryRow,
} from './setlist-entry.repository';
import {
  deleteSessionLink,
  didClaimSetlistWithin,
  deleteSetlistWithEntries,
  findAudienceChoiceSetlistOfSession,
  findSetlistById,
  insertAudienceChoiceSetlistWithin,
  insertSessionLinkAtEndWithin,
  insertSetlistWithin,
  listAllSessionLinks,
  listManualSetlistSongIdsOfSession,
  listSetlists,
  listSetlistsOfSession,
  runInOneSetlistTransaction,
  type SetlistRow,
  updateSetlistName,
} from './setlists.repository';
import {
  DEFAULT_SETLIST_KIND,
  type setlistCreateSchema,
  type setlistRenameSchema,
} from './setlists.schema';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

type SetlistCreateInput = z.infer<typeof setlistCreateSchema>;

export type SetlistAnswer = Setlist<SetlistRow>;

export type LinkOutcome = { kind: 'ok' } | { kind: 'not-found' };

async function notifySetlistChanged(
  setlist: Pick<SetlistRow, 'id' | 'name'>,
  actor: WriteActor,
): Promise<void> {
  await notifyBand({
    kind: 'setlist-changed',
    actorMemberId: actor.memberId,
    setlistId: setlist.id,
    setlistName: setlist.name,
  });
}

export async function notifySetlistChangedById(
  setlistId: string,
  actor: WriteActor,
): Promise<void> {
  const setlist = await findSetlistById(setlistId);
  if (setlist === null) return;
  await notifySetlistChanged(setlist, actor);
}

async function readSetlistCatalogue() {
  const setlists = (await listSetlists()).map((row) => projectSetlist(row));
  addWideEventFields({ 'setlist.listed': setlists.length });
  const setlistIds = setlists.map((setlist) => setlist.id);
  const [entryOwners, links] = await Promise.all([
    listEntryOwners(setlistIds),
    listAllSessionLinks(),
  ]);
  const songCounts = tallySongsPerSetlist(setlistIds, entryOwners);
  return { setlists, links, summaries: buildSetlistSummaries(setlists, songCounts, links) };
}

// @FollowsBlueprint service-read-model
export async function getAllSetlists(): Promise<SetlistSummary[]> {
  return (await readSetlistCatalogue()).summaries;
}

// @FollowsBlueprint service-read-model
export async function getSetlistCatalogue(): Promise<SetlistCatalogueRow[]> {
  const { setlists, links, summaries } = await readSetlistCatalogue();
  return placeSetlistsInSessions(summaries, setlists, links);
}

export async function getSetlistsOfSession(sessionId: string): Promise<SetlistSummary[]> {
  const setlists = (await listSetlistsOfSession(sessionId)).map((row) => projectSetlist(row));
  addWideEventFields({ 'session.id': sessionId, 'setlist.listed': setlists.length });
  const setlistIds = setlists.map((setlist) => setlist.id);
  const entryOwners = await listEntryOwners(setlistIds);
  return buildSetlistSummaries(
    setlists,
    tallySongsPerSetlist(setlistIds, entryOwners),
    setlists.map((setlist) => ({ setlistId: setlist.id, sessionId })),
  );
}

export async function findSetlist(setlistId: string): Promise<SetlistAnswer | null> {
  addWideEventFields({ 'setlist.id': setlistId });
  const setlist = await findSetlistById(setlistId);
  return setlist === null ? null : projectSetlist(setlist);
}

async function attachToSessionWithin(
  executor: DatabaseExecutor,
  sessionId: string,
  writeSetlist: () => Promise<SetlistRow>,
): Promise<SetlistRow | null> {
  const isSessionClaimed = await didClaimSessionWithin(executor, sessionId);
  if (!isSessionClaimed) return null;
  const setlist = await writeSetlist();
  await insertSessionLinkAtEndWithin(executor, sessionId, setlist.id);
  return setlist;
}

export async function createSetlist(
  input: SetlistCreateInput,
  actor: WriteActor,
): Promise<{ kind: 'ok'; setlist: SetlistAnswer } | { kind: 'session-not-found' }> {
  const { id, name, sessionId } = input;
  const written = await runInOneSetlistTransaction(async (executor) => {
    const isSessionMissing =
      sessionId !== null && !(await didClaimSessionWithin(executor, sessionId));
    if (isSessionMissing) return null;
    const inserted = await insertSetlistWithin(executor, { id, name, kind: DEFAULT_SETLIST_KIND });
    if (sessionId !== null && inserted.isNew) {
      await insertSessionLinkAtEndWithin(executor, sessionId, inserted.row.id);
    }
    return inserted;
  });
  if (written === null) return { kind: 'session-not-found' };
  const setlist = projectSetlist(written.row);
  addWideEventFields({ 'setlist.id': setlist.id, 'session.id': sessionId });
  if (!written.isNew) return { kind: 'ok', setlist };
  await notifySetlistChanged(setlist, actor);
  return { kind: 'ok', setlist };
}

export type RenameOutcome =
  | { kind: 'ok'; setlist: SetlistAnswer }
  | { kind: 'not-found' }
  | { kind: 'not-renamable' };

export type SetlistRename = Readonly<z.infer<typeof setlistRenameSchema>>;

// @FollowsBlueprint service-crud-update
export async function renameSetlist(
  setlistId: string,
  { name, seen }: SetlistRename,
  actor: WriteActor,
): Promise<RenameOutcome> {
  addWideEventFields({ 'setlist.id': setlistId });
  const existing = await findSetlistById(setlistId);
  if (existing === null) return { kind: 'not-found' };
  if (!isSetlistRenamable(resolveSetlistKind(existing.kind))) return { kind: 'not-renamable' };
  const setlist = await updateSetlistName(setlistId, name, seen);
  if (setlist === null) return { kind: 'not-found' };
  await notifySetlistChanged(setlist, actor);
  return { kind: 'ok', setlist: projectSetlist(setlist) };
}

export async function getManualSetlistSongIdsOfSession(sessionId: string): Promise<string[]> {
  return await listManualSetlistSongIdsOfSession(sessionId);
}

export async function findOrCreateAudienceChoiceSetlist(
  sessionId: string,
): Promise<SetlistRow | null> {
  const existing = await findAudienceChoiceSetlistOfSession(sessionId);
  if (existing !== null) return existing;
  return await runInOneSetlistTransaction(
    async (executor) =>
      await attachToSessionWithin(
        executor,
        sessionId,
        async () => await insertAudienceChoiceSetlistWithin(executor, sessionId),
      ),
  );
}

// @FollowsBlueprint service-facade-reexport
export { didClaimSetlistWithin, runInOneSetlistTransaction } from './setlists.repository';
export { confirmUpdate, defineTool, type ToolAnswer } from '../mcp/mcp.service';

export async function appendSongUnlessGoneWithin(
  executor: DatabaseExecutor,
  setlistId: string,
  songId: string,
): Promise<void> {
  if (!(await didClaimSongWithin(executor, songId))) return;
  const position = await nextItemPositionWithin(executor, setlistId);
  await insertEntryWithin(executor, {
    setlistId,
    songId,
    position,
    energy: null,
    lineupOverride: null,
    keyOverride: null,
    capo: null,
    notes: '',
  });
}

export async function removeSetlist(setlistId: string): Promise<DeletionOutcome> {
  addWideEventFields({ 'setlist.id': setlistId });
  return await deleteSetlistWithEntries(setlistId);
}

export async function linkSetlistToSession(
  setlistId: string,
  sessionId: string,
  actor: WriteActor,
): Promise<LinkOutcome> {
  addWideEventFields({ 'setlist.id': setlistId, 'session.id': sessionId });
  const isLinked = await runInOneSetlistTransaction(async (executor) => {
    const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);
    if (!isSetlistClaimed) return false;
    const isSessionClaimed = await didClaimSessionWithin(executor, sessionId);
    if (!isSessionClaimed) return false;
    await insertSessionLinkAtEndWithin(executor, sessionId, setlistId);
    return true;
  });
  if (!isLinked) return { kind: 'not-found' };
  await notifySetlistChangedById(setlistId, actor);
  return { kind: 'ok' };
}

export async function unlinkSetlistFromSession(
  setlistId: string,
  sessionId: string,
  actor: WriteActor,
): Promise<DeletionOutcome> {
  addWideEventFields({ 'setlist.id': setlistId, 'session.id': sessionId });
  const outcome = await deleteSessionLink(sessionId, setlistId);
  if (outcome === 'not-found') return outcome;
  await notifySetlistChangedById(setlistId, actor);
  return outcome;
}

export async function getEntries(setlistId: string): Promise<SetlistEntryRow[]> {
  const setlistEntries = await listEntries(setlistId);
  addWideEventFields({ 'setlist.id': setlistId, 'setlist.entries': setlistEntries.length });
  return setlistEntries;
}

// @FollowsBlueprint service-passthrough
export async function getAllEntries(): Promise<SetlistEntryRow[]> {
  const setlistEntries = await listAllEntries();
  addWideEventFields({ 'setlist.entries': setlistEntries.length });
  return setlistEntries;
}

export async function getEntriesOfSetlists(
  setlistIds: readonly string[],
): Promise<SetlistEntryRow[]> {
  return await listEntriesOfSetlists(setlistIds);
}
