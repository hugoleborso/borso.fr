/** @Feature setlists */

import { type Lineup, normalizeLineup, type StoredLineup } from '@domain/lineup.core';
import { mergeSetlistItems } from '@domain/setlist-order.core';
import { resolveSetlistStatus } from '@domain/setlist-vote.core';
import type { BandRow } from '../band/band-lists.setup';

export interface MinimalSetlistEntry {
  readonly id: string;
  readonly songId: string;
  readonly position: number;
  readonly energy: number | null;
  readonly keyOverride: string | null;
  readonly capo: number | null;
  readonly notes: string;
  readonly lineupOverride: Lineup | null;
}

type EntryRow = BandRow<'setlistEntries'>;
type SetlistRow = BandRow<'setlists'>;
type SessionPlace = SetlistRow['sessionPlaces'][number];

// @FollowsBlueprint utils-pure-module
export function buildPlainEntry(
  named: Pick<EntryRow, 'id' | 'setlistId' | 'songId' | 'position'>,
): EntryRow {
  return {
    ...named,
    energy: null,
    keyOverride: null,
    capo: null,
    notes: '',
    lineupOverride: null,
  };
}

interface RowsHeld {
  readonly entries: readonly EntryRow[];
  readonly breaks: readonly BandRow<'setlistBreaks'>[];
}

export type ItemSeen = Readonly<Record<string, unknown>> & { readonly id: string };

// @FollowsBlueprint utils-pure-module
export function describeItemsSeen(setlistId: string, { entries, breaks }: RowsHeld): ItemSeen[] {
  const isOfSetlist = (row: { readonly setlistId: string }) => row.setlistId === setlistId;
  const songs = entries.filter(isOfSetlist);
  const pauses = breaks.filter(isOfSetlist);
  const orderedIds = mergeSetlistItems(songs, pauses).map(({ id }) => id);
  const seen: ItemSeen[] = [
    ...songs.map(({ id, songId, energy, keyOverride, capo, notes, lineupOverride }) => {
      const settings = { energy, keyOverride, capo, notes, lineupOverride };
      return { id, songId, ...settings };
    }),
    ...pauses.map(({ id, label }) => ({ id, label })),
  ];
  return [...seen].sort(
    (left, right) => orderedIds.indexOf(left.id) - orderedIds.indexOf(right.id),
  );
}

export interface EntryPatchInput {
  readonly songId?: string;
  readonly energy?: number | null;
  readonly keyOverride?: string | null;
  readonly capo?: number | null;
  readonly notes?: string;
  readonly lineupOverride?: StoredLineup | null;
}

export function toEntryPatch(input: EntryPatchInput): Partial<MinimalSetlistEntry> {
  const { lineupOverride, ...rest } = input;
  if (lineupOverride === undefined) return rest;
  return {
    ...rest,
    lineupOverride: lineupOverride === null ? null : normalizeLineup(lineupOverride),
  };
}

// @FollowsBlueprint utils-pure-module
export function groupEntriesBySetlist<Entry extends { readonly setlistId: string }>(
  rows: readonly Entry[],
): Record<string, Entry[]> {
  const grouped: Record<string, Entry[]> = {};
  for (const row of rows) (grouped[row.setlistId] ??= []).push(row);
  return grouped;
}

// @FollowsBlueprint utils-pure-module
export function summarizeSetlists<Setlist extends SetlistRow>(
  setlists: readonly Setlist[],
  knownEntries: readonly Pick<EntryRow, 'setlistId' | 'songId'>[] | undefined,
): Setlist[] {
  const grouped = knownEntries === undefined ? null : groupEntriesBySetlist(knownEntries);
  return setlists.map((setlist) => {
    const status = resolveSetlistStatus(setlist.status);
    if (grouped === null) return { ...setlist, status };
    const songIds = (grouped[setlist.id] ?? []).map((entry) => entry.songId);
    return { ...setlist, status, songIds, songCount: songIds.length };
  });
}

function findPlace(
  { sessionPlaces }: Pick<SetlistRow, 'sessionPlaces'>,
  sessionId: string,
): SessionPlace | undefined {
  return sessionPlaces.find((place) => place.sessionId === sessionId);
}

// @FollowsBlueprint utils-pure-module
export function selectSetlistsOfSession<Setlist extends SetlistRow>(
  setlists: readonly Setlist[],
  sessionId: string,
): Setlist[] {
  return setlists
    .flatMap((setlist) => {
      const place = findPlace(setlist, sessionId);
      return place === undefined ? [] : [{ setlist, position: place.position }];
    })
    .sort((left, right) => left.position - right.position)
    .map(({ setlist }) => setlist);
}

export function selectNextSessionPlace(
  setlists: readonly SetlistRow[],
  sessionId: string,
): SessionPlace {
  const position = setlists.reduce(
    (next, setlist) => Math.max(next, (findPlace(setlist, sessionId)?.position ?? -1) + 1),
    0,
  );
  return { sessionId, position };
}

type SessionLinks = Pick<SetlistRow, 'sessionIds' | 'sessionPlaces'>;

export function unlinkFromSession(
  { sessionIds, sessionPlaces }: SessionLinks,
  sessionId: string,
): SessionLinks {
  return {
    sessionIds: sessionIds.filter((id) => id !== sessionId),
    sessionPlaces: sessionPlaces.filter((place) => place.sessionId !== sessionId),
  };
}

export function linkToSession(links: SessionLinks, place: SessionPlace): SessionLinks {
  if (findPlace(links, place.sessionId) !== undefined) return links;
  return {
    sessionIds: [...links.sessionIds, place.sessionId],
    sessionPlaces: [...links.sessionPlaces, place],
  };
}

export function selectSetlistsNotOnSession<
  TSetlist extends { readonly sessionIds: readonly string[] },
>(setlists: readonly TSetlist[], sessionId: string): TSetlist[] {
  return setlists.filter((setlist) => !setlist.sessionIds.includes(sessionId));
}

// @FollowsBlueprint utils-pure-module
export function toWritableLineup(lineup: Lineup | null): Record<string, string[]> | null {
  if (lineup === null) return null;
  return Object.fromEntries(
    Object.entries(lineup).map(([memberId, instrumentIds]) => [memberId, [...instrumentIds]]),
  );
}

export interface RestoredEntryBody extends Pick<
  MinimalSetlistEntry,
  'id' | 'songId' | 'energy' | 'keyOverride' | 'capo' | 'notes'
> {
  readonly precedingIds: string[];
  readonly lineupOverride: Record<string, string[]> | null;
}

export function buildRestoredEntry(
  entry: MinimalSetlistEntry,
  precedingIds: readonly string[],
): RestoredEntryBody {
  const { id, songId, energy, keyOverride, capo, notes } = entry;
  const lineupOverride = toWritableLineup(entry.lineupOverride);
  const settings = { energy, keyOverride, capo, notes, lineupOverride };
  return { id, songId, ...settings, precedingIds: [...precedingIds] };
}
