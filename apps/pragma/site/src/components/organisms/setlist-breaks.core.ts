/** @Feature setlists */

import { findKnown, type RowsById } from '../../lib/found-row.utils';
import type { OrderRow } from './SetlistOrderList';

export interface PlacedBreak {
  readonly id: string;
  readonly label: string;
  readonly position: number;
  readonly songsBefore: number;
}

export type SetlistLine<TEntry, TBreak extends PlacedBreak> =
  | { readonly kind: 'song'; readonly entry: TEntry; readonly songIndex: number }
  | { readonly kind: 'break'; readonly setlistBreak: TBreak };

// @FollowsBlueprint core-projection
export function groupBreaksBySongsBefore<TBreak extends PlacedBreak>(
  breaks: readonly TBreak[],
): ReadonlyMap<number, readonly TBreak[]> {
  const grouped = new Map<number, TBreak[]>();
  const inOrder = breaks.toSorted((left, right) => left.position - right.position);
  for (const setlistBreak of inOrder) {
    const group = grouped.get(setlistBreak.songsBefore) ?? [];
    group.push(setlistBreak);
    grouped.set(setlistBreak.songsBefore, group);
  }
  return grouped;
}

export function interleaveBreaks<TEntry, TBreak extends PlacedBreak>(
  entries: readonly TEntry[],
  breaks: readonly TBreak[],
): SetlistLine<TEntry, TBreak>[] {
  const grouped = groupBreaksBySongsBefore(breaks);
  const breakLines = (songsBefore: number): SetlistLine<TEntry, TBreak>[] =>
    (grouped.get(songsBefore) ?? []).map((setlistBreak) => ({ kind: 'break', setlistBreak }));
  const lines = entries.flatMap((entry, songIndex): SetlistLine<TEntry, TBreak>[] => [
    ...breakLines(songIndex),
    { kind: 'song', entry, songIndex },
  ]);
  const trailing = [...grouped.keys()]
    .filter((songsBefore) => songsBefore >= entries.length)
    .flatMap(breakLines);
  return [...lines, ...trailing];
}

export function recountSongsBefore<TBreak extends PlacedBreak>(
  breaks: readonly TBreak[],
  orderedIds: readonly string[],
): TBreak[] {
  const breakIds = new Set(breaks.map((setlistBreak) => setlistBreak.id));
  const placement = new Map<string, { songsBefore: number; position: number }>();
  let songCount = 0;
  for (const [position, id] of orderedIds.entries()) {
    if (breakIds.has(id)) placement.set(id, { songsBefore: songCount, position });
    else songCount += 1;
  }
  return breaks.map((setlistBreak) => ({
    ...setlistBreak,
    ...placement.get(setlistBreak.id),
  }));
}

export function withdrawSongFromBreaks<TBreak extends PlacedBreak>(
  breaks: readonly TBreak[],
  songIndex: number,
): TBreak[] {
  return breaks.map((setlistBreak) =>
    setlistBreak.songsBefore > songIndex
      ? { ...setlistBreak, songsBefore: setlistBreak.songsBefore - 1 }
      : setlistBreak,
  );
}

export interface RemovedItem {
  readonly id: string;
  readonly precedingIds: readonly string[];
}

export function placeIdAfter(
  ids: readonly string[],
  placedId: string,
  precedingIds: readonly string[],
): string[] {
  const others = ids.filter((id) => id !== placedId);
  const index = others.findLastIndex((id) => precedingIds.includes(id)) + 1;
  return others.toSpliced(index, 0, placedId);
}

export function arrangeStored(
  storedIds: readonly string[],
  shownIds: readonly string[],
  removedEarlier: readonly RemovedItem[],
): string[] {
  const missingIds = storedIds.filter((id) => !shownIds.includes(id));
  const arranged = missingIds.reduce<readonly string[]>((ids, id) => {
    const removed = removedEarlier.findLast((item) => item.id === id);
    const storedBefore = storedIds.slice(0, storedIds.indexOf(id));
    return placeIdAfter(ids, id, removed?.precedingIds ?? storedBefore);
  }, shownIds);
  return arranged.filter((id) => storedIds.includes(id));
}

export function listIdsBefore(
  shownIds: readonly string[],
  itemId: string,
  removedEarlier: readonly RemovedItem[],
): string[] {
  const allIds = removedEarlier.reduceRight<readonly string[]>(
    (ids, { id, precedingIds }) => (ids.includes(id) ? ids : placeIdAfter(ids, id, precedingIds)),
    shownIds,
  );
  return allIds.slice(0, allIds.indexOf(itemId));
}

export function selectBreakTitle(label: string, unnamedTitle: string): string {
  return label === '' ? unnamedTitle : label;
}

export function selectChangedLabel(draft: string, savedLabel: string): string | null {
  const trimmed = draft.trim();
  return trimmed === savedLabel ? null : trimmed;
}

export function isSubmitKey(key: string): boolean {
  return key === 'Enter';
}

export function isBreakLine(line: { readonly kind: 'song' | 'break' }): boolean {
  return line.kind === 'break';
}

interface OrderEntry {
  readonly id: string;
  readonly songId: string;
  readonly energy: number | null;
}

interface OrderSong {
  readonly title: string;
  readonly durationSeconds?: number | null;
  readonly baseEnergy?: number | null;
}

export function toOrderRows(
  lines: readonly SetlistLine<OrderEntry, PlacedBreak>[],
  songsById: RowsById<OrderSong>,
  unnamedBreakTitle: string,
): OrderRow[] {
  return lines.map((line): OrderRow => {
    if (line.kind === 'break') {
      return {
        id: line.setlistBreak.id,
        kind: 'break',
        title: selectBreakTitle(line.setlistBreak.label, unnamedBreakTitle),
        durationSeconds: null,
        entryEnergy: null,
        songEnergy: null,
      };
    }
    const song = findKnown(songsById, line.entry.songId);
    return {
      id: line.entry.id,
      kind: 'song',
      title: song?.title ?? '',
      durationSeconds: song?.durationSeconds ?? null,
      entryEnergy: line.entry.energy,
      songEnergy: song?.baseEnergy ?? null,
    };
  });
}

export function listItemIds(entryIds: readonly string[], breaks: readonly PlacedBreak[]): string[] {
  return interleaveBreaks(entryIds, breaks).map((line) =>
    line.kind === 'song' ? line.entry : line.setlistBreak.id,
  );
}

export function selectInsertedBreakPosition(
  breaks: readonly PlacedBreak[],
  songsBefore: number,
): number {
  const neighbours = breaks.filter((setlistBreak) => setlistBreak.songsBefore === songsBefore);
  const firstPosition = Math.min(
    songsBefore + 1,
    ...neighbours.map((setlistBreak) => setlistBreak.position),
  );
  return firstPosition - 1;
}
