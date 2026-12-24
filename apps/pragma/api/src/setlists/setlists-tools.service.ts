import type { DeletionOutcome } from '../helpers/persistence/deletion.core';
import {
  type NamedLineupInput,
  readLineupNames,
  resolveNamedLineupOrRefuse,
} from '../instruments/instruments.service';
import {
  refuseTool,
  refuseUnresolvedReference,
  resolveReference,
  type ToolAnswer,
} from '../mcp/mcp.service';
import { describeInvalidFields } from '../mcp/tool-refusal.core';
import { getTransitionComments } from '../transitions/transitions.service';
import type { WriteActor } from '../notifications/notifications.service';
import type { GearItemToolView } from '../gear-items/gear-item-tool.core';
import { readGearItemsForTool } from '../gear-items/gear-items.service';
import { attachConcertGear } from '../sessions/session-tool.core';
import {
  readSessionForTool,
  resolveSessionId,
  type SessionToolView,
} from '../sessions/sessions.service';
import { getSongs } from '../songs/songs.service';
import {
  deleteEntryWithin,
  insertEntryWithin,
  listEntries,
  listEntriesOfSetlists,
} from './setlist-entry.repository';
import { compactItemsWithin, nextItemPositionWithin } from './setlist-position.service';
import {
  attachTransitionComments,
  type CreationOnlyFields,
  describeSetlist,
  type EntryWithTransitionView,
  listCreationOnlyIssues,
  listNamedCandidates,
  matchEntryReference,
  nameSongs,
  planEntryOrder,
  projectEntriesForTool,
  projectSetlistsWithEntries,
  type ReorderRequest,
  type BreakToolRequest,
  selectBreakToolAction,
} from './setlist-tool.core';
import type { SetlistSummary } from './setlists.core';
import {
  didClaimSetlistWithin,
  findSetlistById,
  listSetlists,
  listSetlistsOfSession,
  runInOneSetlistTransaction,
} from './setlists.repository';
import {
  getAllSetlists,
  getSetlistsOfSession,
  linkSetlistToSession,
  type LinkOutcome,
  notifySetlistChangedById,
  unlinkSetlistFromSession,
} from './setlists.service';
import { getBreaks } from './setlist-break.service';
import {
  addBreakForTool,
  BREAK_UNCLEAR,
  removeBreakForTool,
  renameBreakForTool,
} from './setlist-break-tools.service';
import { reorderEntries, type ReorderResult } from './setlist-entry.service';
import type { SetlistEntryPersistedUpdate } from './setlists.schema';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export { resolveSessionId } from '../sessions/sessions.service';
export { defineDeletion, type ToolActor } from '../mcp/mcp.service';
export { resolveSongIds } from '../songs/songs.service';

export async function resolveSetlistId(reference: string): Promise<string> {
  return await resolveReference('setlist', reference, async () =>
    listNamedCandidates(await listSetlists()),
  );
}

export async function getSetlistsForTool(
  sessionReference: string | undefined,
  now: Date,
): Promise<SetlistSummary[]> {
  if (sessionReference === undefined) return await getAllSetlists();
  return await getSetlistsOfSession(await resolveSessionId(sessionReference, now));
}

export interface BreakToolView {
  readonly breakId: string;
  readonly label: string;
  readonly afterSongCount: number;
}

export interface SetlistToolView {
  readonly setlist: ReturnType<typeof describeSetlist>;
  readonly entries: readonly EntryWithTransitionView[];
  readonly breaks: readonly BreakToolView[];
}

export async function readSetlistForTool(setlistId: string): Promise<SetlistToolView | null> {
  const [setlist, entries, songs, names, transitionComments, breaks] = await Promise.all([
    findSetlistById(setlistId),
    listEntries(setlistId),
    getSongs(),
    readLineupNames(),
    getTransitionComments(),
    getBreaks(setlistId),
  ]);
  if (setlist === null) return null;
  return {
    setlist: describeSetlist(setlist),
    entries: attachTransitionComments(
      projectEntriesForTool(entries, songs, names),
      transitionComments,
    ),
    breaks: breaks.map((setlistBreak) => ({
      breakId: setlistBreak.id,
      label: setlistBreak.label,
      afterSongCount: setlistBreak.songsBefore,
    })),
  };
}

export function refuseCreationOnlyFields(fields: CreationOnlyFields): void {
  const issues = listCreationOnlyIssues(fields);
  if (issues.length > 0) refuseTool(describeInvalidFields(issues));
}

export interface SessionPlanToolView {
  readonly session:
    | SessionToolView
    | (SessionToolView & { readonly gear: readonly GearItemToolView[] });
  readonly setlists: ReturnType<typeof projectSetlistsWithEntries>;
}

export async function readSessionPlanForTool(
  reference: string,
  now: Date,
): Promise<SessionPlanToolView | null> {
  const sessionId = await resolveSessionId(reference, now);
  const [session, setlists, songs, names, gear] = await Promise.all([
    readSessionForTool(sessionId),
    listSetlistsOfSession(sessionId),
    getSongs(),
    readLineupNames(),
    readGearItemsForTool(sessionId),
  ]);
  if (session === null) return null;
  const sessionEntries = await listEntriesOfSetlists(setlists.map((setlist) => setlist.id));
  return {
    session: attachConcertGear(session, gear),
    setlists: projectSetlistsWithEntries(setlists, sessionEntries, songs, names),
  };
}

export async function resolveEntryIds(
  setlistId: string,
  references: readonly string[],
): Promise<string[]> {
  const [setlistEntries, songs] = await Promise.all([listEntries(setlistId), getSongs()]);
  return references.map((reference) => {
    const match = matchEntryReference(setlistEntries, songs, reference);
    if (match.kind === 'found') return match.id;
    return refuseUnresolvedReference('entry', reference, match);
  });
}

export async function resolveEntryId(setlistId: string, reference: string): Promise<string> {
  const [entryId] = await resolveEntryIds(setlistId, [reference]);
  return entryId ?? reference;
}

export interface ReorderReferences {
  readonly order?: readonly string[] | undefined;
  readonly move?: { readonly entry: string; readonly position: number } | undefined;
  readonly swap?: readonly string[] | undefined;
}

async function resolveReorderRequest(
  setlistId: string,
  references: ReorderReferences,
): Promise<ReorderRequest> {
  if (references.order !== undefined) {
    return { kind: 'order', entryIds: await resolveEntryIds(setlistId, references.order) };
  }
  if (references.move !== undefined) {
    const entryId = await resolveEntryId(setlistId, references.move.entry);
    return { kind: 'move', entryId, position: references.move.position };
  }
  if (references.swap !== undefined) {
    const [first = '', second = ''] = await resolveEntryIds(setlistId, references.swap);
    return { kind: 'swap', entryIds: [first, second] };
  }
  return { kind: 'none' };
}

export type ToolReorderResult = ReorderResult | { kind: 'empty' };

export async function reorderEntriesForTool(
  setlistId: string,
  references: ReorderReferences,
  actor: WriteActor,
): Promise<ToolReorderResult> {
  const request = await resolveReorderRequest(setlistId, references);
  const currentIds = (await listEntries(setlistId)).map((entry) => entry.id);
  const entryIds = planEntryOrder(currentIds, request);
  if (entryIds === null) return { kind: 'empty' };
  return await reorderEntries(setlistId, entryIds, actor);
}

export async function readEntryTitlesInOrder(setlistId: string): Promise<string[]> {
  const [setlistEntries, songs] = await Promise.all([listEntries(setlistId), getSongs()]);
  return nameSongs(
    setlistEntries.map((entry) => entry.songId),
    songs,
  );
}

export type AppendSongsOutcome = { kind: 'ok'; entryIds: string[] } | { kind: 'not-found' };

export async function appendSongsWithoutNotice(
  setlistId: string,
  songIds: readonly string[],
): Promise<string[] | null> {
  addWideEventFields({ 'setlist.id': setlistId, 'setlist.songs_added': songIds.length });
  return await runInOneSetlistTransaction(async (executor) => {
    const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);
    if (!isSetlistClaimed) return null;
    const firstPosition = await nextItemPositionWithin(executor, setlistId);
    const written: string[] = [];
    for (const [offset, songId] of songIds.entries()) {
      const entry = await insertEntryWithin(executor, {
        setlistId,
        songId,
        position: firstPosition + offset,
        energy: null,
        lineupOverride: null,
        keyOverride: null,
        capo: null,
        notes: '',
      });
      written.push(entry.id);
    }
    return written;
  });
}

export async function appendSongs(
  setlistId: string,
  songIds: readonly string[],
  actor: WriteActor,
): Promise<AppendSongsOutcome> {
  const entryIds = await appendSongsWithoutNotice(setlistId, songIds);
  if (entryIds === null) return { kind: 'not-found' };
  await notifySetlistChangedById(setlistId, actor);
  return { kind: 'ok', entryIds };
}

export async function removeEntriesAndCompact(
  setlistId: string,
  entryIds: readonly string[],
  actor: WriteActor,
): Promise<DeletionOutcome> {
  addWideEventFields({ 'setlist.id': setlistId, 'setlist.songs_removed': entryIds.length });
  const outcome = await runInOneSetlistTransaction(async (executor): Promise<DeletionOutcome> => {
    const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);
    if (!isSetlistClaimed) return 'not-found';
    for (const entryId of entryIds) await deleteEntryWithin(executor, setlistId, entryId);
    await compactItemsWithin(executor, setlistId);
    return 'deleted';
  });
  if (outcome === 'not-found') return outcome;
  await notifySetlistChangedById(setlistId, actor);
  return outcome;
}

export async function buildEntryUpdate(
  changes: Omit<SetlistEntryPersistedUpdate, 'lineupOverride' | 'songId'>,
  lineupOverride: NamedLineupInput | null | undefined,
): Promise<SetlistEntryPersistedUpdate> {
  if (lineupOverride === undefined) return changes;
  if (lineupOverride === null) return { ...changes, lineupOverride: null };
  return { ...changes, lineupOverride: await resolveNamedLineupOrRefuse(lineupOverride) };
}

export async function resolveOptionalSessionId(
  reference: string | undefined,
  now: Date,
): Promise<string | null> {
  if (reference === undefined) return null;
  return await resolveSessionId(reference, now);
}

export async function setSessionLink(
  setlistId: string,
  sessionId: string,
  isUnlinking: boolean,
  actor: WriteActor,
): Promise<LinkOutcome> {
  if (isUnlinking) {
    const outcome = await unlinkSetlistFromSession(setlistId, sessionId, actor);
    if (outcome === 'not-found') return { kind: 'not-found' };
    return { kind: 'ok' };
  }
  return await linkSetlistToSession(setlistId, sessionId, actor);
}

export async function saveBreakForTool(
  setlistId: string,
  request: BreakToolRequest,
  actor: WriteActor,
): Promise<ToolAnswer> {
  const action = selectBreakToolAction(request);
  if (action.kind === 'invalid') return BREAK_UNCLEAR;
  if (action.kind === 'remove') return await removeBreakForTool(setlistId, action, actor);
  if (action.kind === 'rename') return await renameBreakForTool(setlistId, action, actor);
  const afterEntryId = await resolveEntryId(setlistId, action.after);
  return await addBreakForTool(setlistId, { afterEntryId, label: action.label }, actor);
}
