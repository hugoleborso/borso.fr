import { placeIdAfter } from './running-order.core';

export type SetlistItemKind = 'song' | 'break';

export interface SetlistItem {
  readonly id: string;
  readonly kind: SetlistItemKind;
  readonly position: number;
}

interface PositionedRow {
  readonly id: string;
  readonly position: number;
}

function compareItems(left: SetlistItem, right: SetlistItem): number {
  if (left.position !== right.position) return left.position - right.position;
  return left.id.localeCompare(right.id);
}

// @FollowsBlueprint core-projection
export function mergeSetlistItems(
  entries: readonly PositionedRow[],
  breaks: readonly PositionedRow[],
): SetlistItem[] {
  const songs = entries.map((entry): SetlistItem => ({ ...entry, kind: 'song' }));
  const breakItems = breaks.map((row): SetlistItem => ({ ...row, kind: 'break' }));
  return [...songs, ...breakItems].toSorted(compareItems);
}

function withBreaksInTheirSlots(
  items: readonly SetlistItem[],
  songIds: readonly string[],
): string[] {
  const arranged = [...songIds];
  for (const [slot, item] of items.entries()) {
    if (item.kind === 'break') arranged.splice(slot, 0, item.id);
  }
  return arranged;
}

// @FollowsBlueprint core-decision
export function mergeOrder(
  currentIds: readonly string[],
  requestedIds: readonly string[],
): string[] {
  const existing = new Set(currentIds);
  const requested = new Set(requestedIds);
  const merged = [...requested].filter((id) => existing.has(id));
  for (const [index, id] of currentIds.entries()) {
    if (requested.has(id)) continue;
    const followedId = currentIds[index - 1];
    const slot = followedId === undefined ? 0 : merged.indexOf(followedId) + 1;
    merged.splice(slot, 0, id);
  }
  return merged;
}

// @FollowsBlueprint core-decision
export function arrangeReorder(
  items: readonly SetlistItem[],
  requestedIds: readonly string[],
): string[] {
  const requested = new Set(requestedIds);
  const isNamingABreak = items.some((item) => item.kind === 'break' && requested.has(item.id));
  if (isNamingABreak) {
    return mergeOrder(
      items.map((item) => item.id),
      requestedIds,
    );
  }
  const songIds = items.filter((item) => item.kind === 'song').map((item) => item.id);
  return withBreaksInTheirSlots(items, mergeOrder(songIds, requestedIds));
}

export type SongPlace = number | readonly string[];

// @FollowsBlueprint core-decision
export function arrangeReturnedSong(
  items: readonly SetlistItem[],
  songEntryId: string,
  place: SongPlace,
): string[] {
  if (typeof place === 'number') return arrangeSongAt(items, songEntryId, place);
  const itemIds = items.map((item) => item.id);
  return placeIdAfter(itemIds, songEntryId, place);
}

// @FollowsBlueprint core-decision
export function arrangeSongAt(
  items: readonly SetlistItem[],
  songEntryId: string,
  index: number,
): string[] {
  const otherSongIds = items
    .filter((item) => item.kind === 'song' && item.id !== songEntryId)
    .map((item) => item.id);
  return withBreaksInTheirSlots(items, otherSongIds.toSpliced(index, 0, songEntryId));
}

// @FollowsBlueprint core-decision
export function placeBreakAfter(
  itemIds: readonly string[],
  anchorId: string,
  breakId: string,
): string[] | null {
  const anchorIndex = itemIds.indexOf(anchorId);
  if (anchorIndex === -1) return null;
  return itemIds.toSpliced(anchorIndex + 1, 0, breakId);
}

// @FollowsBlueprint core-projection
export function countSongsBeforeEachBreak(
  items: readonly SetlistItem[],
): ReadonlyMap<string, number> {
  const songsBefore = new Map<string, number>();
  let songCount = 0;
  for (const item of items) {
    if (item.kind === 'song') songCount += 1;
    else songsBefore.set(item.id, songCount);
  }
  return songsBefore;
}

interface RowOfSetlist extends PositionedRow {
  readonly setlistId: string;
}

// @FollowsBlueprint core-projection
export function countSongsBefore<BreakRow extends RowOfSetlist>(
  entries: readonly RowOfSetlist[],
  breaks: readonly BreakRow[],
): (BreakRow & { readonly songsBefore: number })[] {
  const setlistIds = [...new Set(breaks.map((row) => row.setlistId))];
  const songsBefore = new Map(
    setlistIds.flatMap((setlistId) => {
      const isOfSetlist = (row: RowOfSetlist) => row.setlistId === setlistId;
      const runningOrder = mergeSetlistItems(
        entries.filter(isOfSetlist),
        breaks.filter(isOfSetlist),
      );
      return [...countSongsBeforeEachBreak(runningOrder)];
    }),
  );
  return breaks.map((row) => ({ ...row, songsBefore: songsBefore.get(row.id) ?? 0 }));
}

const FIRST_POSITION = 0;

// @FollowsBlueprint core-decision
export function selectNextItemPosition(items: readonly SetlistItem[]): number {
  const last = items.at(-1);
  return last === undefined ? FIRST_POSITION : last.position + 1;
}
