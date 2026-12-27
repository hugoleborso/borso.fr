/** @Feature sessions */

import { CONCERT_KIND } from '@domain/upcoming-concerts.core';
import { listStillThere, type RowsById } from '../../lib/found-row.utils';

export interface PickableConcert {
  readonly id: string;
  readonly kind: string;
  readonly date: string;
}

export interface PickedSources {
  readonly concertIds: readonly string[];
  readonly setlistIds: readonly string[];
}

export interface PooledSetlist {
  readonly id: string;
  readonly songIds: readonly string[];
  readonly sessionIds: readonly string[];
}

export interface PracticeSongsEntry {
  readonly id: string;
  readonly songId: string;
  readonly position: number;
}

export interface PracticeSongsSavePlan {
  readonly ownSetlistId: string | null;
  readonly addSongIds: readonly string[];
  readonly removedEntries: readonly { readonly setlistId: string; readonly entryId: string }[];
  readonly unlinkedSetlistIds: readonly string[];
}

export interface PracticeSongsSaveInput {
  readonly practiceId: string;
  readonly practiceSetlists: readonly PooledSetlist[];
  readonly setlistIdsSeen: readonly string[];
  readonly entriesBySetlistId: Readonly<Record<string, readonly PracticeSongsEntry[]>>;
  readonly songsById: RowsById<object>;
  readonly tickedSongIds: readonly string[];
}

const NO_ENTRIES: readonly PracticeSongsEntry[] = [];

function normalizeForSearch(text: string): string {
  // Stryker disable next-line MethodExpression: equivalent mutant, the search text and the query both go through this function, so folding both to upper case matches exactly what folding both to lower case does.
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function newestFirst(left: PickableConcert, right: PickableConcert): number {
  return new Date(right.date).getTime() - new Date(left.date).getTime();
}

function keepFirstOccurrences(songIds: readonly string[]): readonly string[] {
  return [...new Set(songIds)];
}

// @FollowsBlueprint core-view-projection
export function listPickableConcerts<TConcert extends PickableConcert>(
  sessions: readonly TConcert[],
  query: string,
  searchTextOf: (concert: TConcert) => string,
): readonly TConcert[] {
  const needle = normalizeForSearch(query.trim());
  return sessions
    .filter((session) => session.kind === CONCERT_KIND)
    .filter((concert) => normalizeForSearch(searchTextOf(concert)).includes(needle))
    .toSorted(newestFirst);
}

// @FollowsBlueprint core-view-projection
export function listPickableSetlists<TSetlist extends PooledSetlist>(
  setlists: readonly TSetlist[],
  orderedIds: readonly string[],
  practiceId: string,
  query: string,
  labelOf: (setlist: TSetlist) => string,
): readonly TSetlist[] {
  const needle = normalizeForSearch(query.trim());
  return setlists
    .filter((setlist) => !setlist.sessionIds.includes(practiceId))
    .filter((setlist) => normalizeForSearch(labelOf(setlist)).includes(needle))
    .toSorted((left, right) => orderedIds.indexOf(left.id) - orderedIds.indexOf(right.id));
}

// @FollowsBlueprint core-view-projection
export function poolPickedSongIds(
  picked: PickedSources,
  setlists: readonly PooledSetlist[],
): readonly string[] {
  const ofConcerts = picked.concertIds.flatMap((concertId) =>
    setlists.filter((setlist) => setlist.sessionIds.includes(concertId)),
  );
  const ofSetlists = picked.setlistIds.flatMap((setlistId) =>
    setlists.filter((setlist) => setlist.id === setlistId),
  );
  return keepFirstOccurrences([...ofConcerts, ...ofSetlists].flatMap((setlist) => setlist.songIds));
}

// @FollowsBlueprint core-view-projection
export function listPracticeSongIds(
  practiceSetlists: readonly { readonly id: string }[],
  entriesBySetlistId: Readonly<Record<string, readonly PracticeSongsEntry[]>>,
): readonly string[] {
  return keepFirstOccurrences(
    practiceSetlists.flatMap((setlist) =>
      (entriesBySetlistId[setlist.id] ?? NO_ENTRIES)
        .toSorted((left, right) => left.position - right.position)
        .map((entry) => entry.songId),
    ),
  );
}

// @FollowsBlueprint core-view-projection
export function listPickableSongIds(
  pooledSongIds: readonly string[],
  practiceSongIds: readonly string[],
): readonly string[] {
  return keepFirstOccurrences([...pooledSongIds, ...practiceSongIds]);
}

// @FollowsBlueprint core-decision
export function togglePickedId(pickedIds: readonly string[], id: string): string[] {
  if (pickedIds.includes(id)) return pickedIds.filter((picked) => picked !== id);
  return [...pickedIds, id];
}

export interface PracticeTicks {
  readonly added: readonly string[];
  readonly removed: readonly string[];
}

export const NO_TICKS: PracticeTicks = { added: [], removed: [] };

// @FollowsBlueprint core-view-projection
export function selectTickedSongIds(
  practiceSongIds: readonly string[],
  { added, removed }: PracticeTicks,
): readonly string[] {
  const kept = practiceSongIds.filter((songId) => !removed.includes(songId));
  return keepFirstOccurrences([...kept, ...added]);
}

// @FollowsBlueprint core-decision
export function toggleTick(
  practiceSongIds: readonly string[],
  ticks: PracticeTicks,
  songId: string,
): PracticeTicks {
  const isTicked = selectTickedSongIds(practiceSongIds, ticks).includes(songId);
  const added = ticks.added.filter((id) => id !== songId);
  const removed = ticks.removed.filter((id) => id !== songId);
  if (isTicked) return { added, removed: [...removed, songId] };
  return { added: practiceSongIds.includes(songId) ? added : [...added, songId], removed };
}

function isOwnedBy(setlist: PooledSetlist, practiceId: string): boolean {
  return setlist.sessionIds.length === 1 && setlist.sessionIds[0] === practiceId;
}

// @FollowsBlueprint core-decision
export function planPracticeSongsSave(input: PracticeSongsSaveInput): PracticeSongsSavePlan {
  const owned = input.practiceSetlists.filter((setlist) => isOwnedBy(setlist, input.practiceId));
  const shared = input.practiceSetlists.filter((setlist) => !isOwnedBy(setlist, input.practiceId));
  const ownedEntries = owned.flatMap((setlist) =>
    (input.entriesBySetlistId[setlist.id] ?? NO_ENTRIES).map((entry) => ({
      setlistId: setlist.id,
      entry,
    })),
  );
  const linkedSince = shared.filter(({ id }) => !input.setlistIdsSeen.includes(id));
  const heldEntries = [
    ...ownedEntries.map(({ entry }) => entry),
    ...linkedSince.flatMap(({ id }) => input.entriesBySetlistId[id] ?? NO_ENTRIES),
  ];
  const heldSongIds = new Set(heldEntries.map(({ songId }) => songId));
  return {
    ownSetlistId: owned[0]?.id ?? null,
    addSongIds: keepFirstOccurrences(
      listStillThere(input.songsById, input.tickedSongIds).filter(
        (songId) => !heldSongIds.has(songId),
      ),
    ),
    removedEntries: ownedEntries
      .filter(({ entry }) => !input.tickedSongIds.includes(entry.songId))
      .map(({ setlistId, entry }) => ({ setlistId, entryId: entry.id })),
    unlinkedSetlistIds: shared
      .map(({ id }) => id)
      .filter((id) => input.setlistIdsSeen.includes(id)),
  };
}
