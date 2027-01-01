/** @Feature setlists */

import { placeIdAfter } from '@domain/running-order.core';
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
  const inOrder = [...breaks].sort((left, right) => left.position - right.position);
  for (const setlistBreak of inOrder) {
    const group = grouped.get(setlistBreak.songsBefore) ?? [];
    group.push(setlistBreak);
    grouped.set(setlistBreak.songsBefore, group);
  }
  return grouped;
}

export function listTrailingBreakCounts(
  grouped: ReadonlyMap<number, unknown>,
  entryCount: number,
): number[] {
  return [...grouped.keys()].filter((songsBefore) => songsBefore >= entryCount);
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
  const trailing = listTrailingBreakCounts(grouped, entries.length).flatMap(breakLines);
  return [...lines, ...trailing];
}

export interface RemovedItem {
  readonly id: string;
  readonly precedingIds: readonly string[];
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

export interface TypedLabel {
  readonly text: string;
  readonly seen: string;
}

// @FollowsBlueprint core-view-projection
export function takeBackSentLabel(
  typed: TypedLabel | null,
  refused: string,
  seen: string,
): TypedLabel | null {
  return typed?.seen === refused ? { ...typed, seen } : typed;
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
