/** @Feature setlists */

import { countSongsBefore, mergeSetlistItems, type SetlistItem } from '@domain/setlist-order.core';
import type { BandRow } from '../band/band-lists.setup';
import { readBand } from '../band/band.setup';

export type SetlistBreak = BandRow<'setlistBreaks'>;

interface SetlistRows {
  readonly entries: readonly BandRow<'setlistEntries'>[];
  readonly breaks: readonly SetlistBreak[];
}

function readSetlistRows(setlistId: string): SetlistRows {
  const { setlistEntries, setlistBreaks } = readBand().collections;
  const isOfSetlist = (row: { readonly setlistId: string }): boolean => row.setlistId === setlistId;
  return {
    entries: setlistEntries.toArray.filter(isOfSetlist),
    breaks: setlistBreaks.toArray.filter(isOfSetlist),
  };
}

export function listSetlistItems(setlistId: string): SetlistItem[] {
  const { entries, breaks } = readSetlistRows(setlistId);
  return mergeSetlistItems(entries, breaks);
}

export function listPlacedBreaks(setlistId: string): SetlistBreak[] {
  const { entries, breaks } = readSetlistRows(setlistId);
  return countSongsBefore(entries, breaks);
}

// @FollowsBlueprint query-band-change
export function placeSetlistItems(orderedIds: readonly string[]): void {
  const { setlistEntries, setlistBreaks } = readBand().collections;
  for (const [position, id] of orderedIds.entries()) {
    const place = (row: object): void => {
      Object.assign(row, { position });
    };
    const isSong = setlistEntries.has(id);
    if (isSong) setlistEntries.update(id, place);
    else setlistBreaks.update(id, place);
  }
}
