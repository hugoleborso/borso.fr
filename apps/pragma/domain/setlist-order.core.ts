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

function compareItems(left: PositionedRow, right: PositionedRow): number {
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
  return [...songs, ...breakItems].sort(compareItems);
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
  let slot = 0;
  for (const id of currentIds) {
    if (!requested.has(id)) merged.splice(slot, 0, id);
    slot = merged.indexOf(id) + 1;
  }
  return merged;
}

export function isSameOrder(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

export type OrderChange = 'none' | 'requested' | 'conflict';

// @FollowsBlueprint core-decision
export function compareOrderChanges(
  seenIds: readonly string[],
  currentIds: readonly string[],
  requestedIds: readonly string[],
): OrderChange {
  const seen = new Set(seenIds);
  const current = new Set(currentIds);
  const requested = new Set(requestedIds);
  const seenOrder = [...seen].filter((id) => current.has(id) && requested.has(id));
  const requestedOrder = requestedIds.filter((id) => seen.has(id) && current.has(id));
  const currentOrder = currentIds.filter((id) => seen.has(id) && requested.has(id));
  if (isSameOrder(requestedOrder, seenOrder)) return 'none';
  const isCurrentReordered = !isSameOrder(currentOrder, seenOrder);
  const isConflict = isCurrentReordered && !isSameOrder(requestedOrder, currentOrder);
  return isConflict ? 'conflict' : 'requested';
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

export interface SeenReorder {
  readonly orderedIds: string[];
  readonly conflictingParts: readonly string[];
}

export const ORDER_PART = 'order';

// @FollowsBlueprint core-decision
export function listOrderConflicts(
  seenIds: readonly string[] | undefined,
  currentIds: readonly string[],
  requestedIds: readonly string[],
): string[] {
  const orderChange = compareOrderChanges(seenIds ?? currentIds, currentIds, requestedIds);
  return orderChange === 'conflict' ? [ORDER_PART] : [];
}

// @FollowsBlueprint core-decision
export function arrangeSeenReorder(
  items: readonly SetlistItem[],
  requestedIds: readonly string[],
  seenIds: readonly string[] | undefined,
): SeenReorder {
  const currentIds = items.map((item) => item.id);
  const orderChange = compareOrderChanges(seenIds ?? currentIds, currentIds, requestedIds);
  if (orderChange === 'conflict') return { orderedIds: currentIds, conflictingParts: [ORDER_PART] };
  const orderedIds = orderChange === 'none' ? currentIds : arrangeReorder(items, requestedIds);
  return { orderedIds, conflictingParts: [] };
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
  return withBreaksInTheirSlots(items, [
    ...otherSongIds.slice(0, index),
    songEntryId,
    ...otherSongIds.slice(index),
  ]);
}

// @FollowsBlueprint core-decision
export function placeBreakAfter(
  itemIds: readonly string[],
  anchorId: string,
  breakId: string,
): string[] | null {
  const anchorIndex = itemIds.indexOf(anchorId);
  if (anchorIndex === -1) return null;
  return [...itemIds.slice(0, anchorIndex + 1), breakId, ...itemIds.slice(anchorIndex + 1)];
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
  return breaks.map((row) => {
    const ownEntries = entries.filter((entry) => entry.setlistId === row.setlistId);
    return { ...row, songsBefore: [...ownEntries, row].sort(compareItems).indexOf(row) };
  });
}

const FIRST_POSITION = 0;

// @FollowsBlueprint core-decision
export function selectNextItemPosition(items: readonly SetlistItem[]): number {
  const last = items.at(-1);
  return last === undefined ? FIRST_POSITION : last.position + 1;
}
