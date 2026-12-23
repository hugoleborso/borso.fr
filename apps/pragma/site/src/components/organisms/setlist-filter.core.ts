/** @Feature setlists */

import type { InstrumentIcon } from '@domain/instrument.core';
import { instrumentsHeldBy, resolveLineup } from '@domain/lineup.core';
import { findKnown, indexRows, type RowsById } from '../../lib/found-row.utils';
import { selectInstrumentIdsNamedInWords } from '../molecules/lineup-slots.core';
import type { SetlistEditorEntry, SetlistEditorSong } from './setlist-editor.utils';

export interface FilterableEntry extends SetlistEditorEntry {
  readonly id: string;
}

export interface FilterEntriesResult<TEntry extends FilterableEntry> {
  readonly visibleEntries: readonly TEntry[];
  readonly instrumentIdsByEntryId: Readonly<Record<string, readonly string[]>>;
}

// @FollowsBlueprint core-view-projection
export function filterEntriesForMember<TEntry extends FilterableEntry>(
  entries: readonly TEntry[],
  songsById: RowsById<SetlistEditorSong>,
  selectedMemberId: string | null,
): FilterEntriesResult<TEntry> {
  if (selectedMemberId === null) {
    return { visibleEntries: entries, instrumentIdsByEntryId: {} };
  }
  const visibleEntries: TEntry[] = [];
  const instrumentIdsByEntryId: Record<string, readonly string[]> = {};
  for (const entry of entries) {
    const instrumentIds = resolveInstrumentsForMember(entry, songsById, selectedMemberId);
    if (instrumentIds.length === 0) continue;
    visibleEntries.push(entry);
    instrumentIdsByEntryId[entry.id] = instrumentIds;
  }
  return { visibleEntries, instrumentIdsByEntryId };
}

function resolveInstrumentsForMember(
  entry: SetlistEditorEntry,
  songsById: RowsById<SetlistEditorSong>,
  memberId: string,
): readonly string[] {
  const song = findKnown(songsById, entry.songId);
  if (song === undefined) return [];
  return instrumentsHeldBy(resolveLineup(song.defaultLineup, entry.lineupOverride), memberId);
}

export interface BandInstrument {
  readonly id: string;
  readonly name: string;
  readonly icon: InstrumentIcon;
}

export interface HeldInstrument {
  readonly instrumentId: string;
  readonly name: string;
  readonly icon: InstrumentIcon;
  readonly isNameNeeded: boolean;
}

export function describeHeldInstrumentsByEntryId(
  instrumentIdsByEntryId: Readonly<Record<string, readonly string[]>>,
  instruments: readonly BandInstrument[],
): Readonly<Record<string, readonly HeldInstrument[]>> {
  const instrumentsById = indexRows(instruments);
  const namedInWords = selectInstrumentIdsNamedInWords(instruments);
  const heldInstrumentsByEntryId: Record<string, readonly HeldInstrument[]> = {};
  for (const [entryId, instrumentIds] of Object.entries(instrumentIdsByEntryId)) {
    heldInstrumentsByEntryId[entryId] = instrumentIds.flatMap((instrumentId) => {
      const instrument = findKnown(instrumentsById, instrumentId);
      if (instrument === undefined) return [];
      return [
        {
          instrumentId,
          name: instrument.name,
          icon: instrument.icon,
          isNameNeeded: namedInWords.has(instrumentId),
        },
      ];
    });
  }
  return heldInstrumentsByEntryId;
}
