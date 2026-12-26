/** @Feature setlists */

import type { CoverTile } from '@domain/source-track.core';
import type { Modifier } from '@dnd-kit/core';
import type { Transform } from '@dnd-kit/utilities';
import type { InstrumentFamily } from '@domain/instrument.core';
import { type Lineup, resolveLineup } from '@domain/lineup.core';
import { findKnown, type RowsById } from '../../lib/found-row.utils';
import type { SongStatus } from '@domain/song-status.core';
import type { EntrySheetSong } from './SetlistEntrySheet';

type DragModifierArgument = Parameters<Modifier>[0];

export interface SetlistEditorSong {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
  readonly deezerAlbumId?: string | null;
  readonly sourceTracks: readonly CoverTile[];
  readonly deezerTrackId?: string | null;
  readonly spotifyTrackId?: string | null;
  readonly status?: SongStatus;
  readonly tonalityStart?: string | null;
  readonly tonalityEnd?: string | null;
  readonly baseEnergy?: number | null;
  readonly defaultLineup: Lineup;
}

export interface SetlistEditorInstrument {
  readonly id: string;
  readonly name: string;
  readonly family: InstrumentFamily;
}

export interface SetlistEditorEntry {
  readonly songId: string;
  readonly lineupOverride: Lineup | null;
}

export function tonalityLabelFor(song: SetlistEditorSong | undefined): string | null {
  if (song === undefined) return null;
  const start = song.tonalityStart ?? null;
  const end = song.tonalityEnd ?? null;
  if (start === null) return null;
  if (end !== null && end !== start) return `${start} → ${end}`;
  return start;
}

export interface ClipboardSetlistEntry {
  readonly songId: string;
  readonly keyOverride: string | null;
}

// @FollowsBlueprint utils-pure-module
export function formatSetlistOrder(
  entries: readonly ClipboardSetlistEntry[],
  songsById: RowsById<SetlistEditorSong>,
): string | null {
  if (songsById === undefined) return null;
  return entries
    .flatMap((entry, index) => {
      const position = index + 1;
      const song = findKnown(songsById, entry.songId);
      if (song === undefined) return [];
      const key = entry.keyOverride ?? tonalityLabelFor(song);
      const keySuffix = key !== null && key !== '' ? ` (${key})` : '';
      return `${position}. ${song.title} — ${song.artist}${keySuffix}`;
    })
    .join('\n');
}

export function instrumentFamilyMap(
  instruments: readonly SetlistEditorInstrument[],
): Record<string, { family: InstrumentFamily }> {
  const out: Record<string, { family: InstrumentFamily }> = {};
  for (const row of instruments) out[row.id] = { family: row.family };
  return out;
}

export function lineupOf(
  entry: SetlistEditorEntry,
  songsById: RowsById<SetlistEditorSong>,
): Lineup | null {
  const song = findKnown(songsById, entry.songId);
  return song === undefined ? null : resolveLineup(song.defaultLineup, entry.lineupOverride);
}

export function compactLineup(lineup: Lineup): Record<string, readonly string[]>;
export function compactLineup(lineup: Lineup | null): Record<string, readonly string[]> | null;
export function compactLineup(lineup: Lineup | null): Record<string, readonly string[]> | null {
  if (lineup === null) return null;
  const played: Record<string, readonly string[]> = {};
  for (const [memberId, instrumentIds] of Object.entries(lineup)) {
    if (instrumentIds.length > 0) played[memberId] = instrumentIds;
  }
  return played;
}

export function listOrphanMemberIds(lineup: Lineup, knownMemberIds: ReadonlySet<string>): string[] {
  const orphans: string[] = [];
  for (const memberId of Object.keys(lineup)) {
    if (!knownMemberIds.has(memberId)) orphans.push(memberId);
  }
  return orphans;
}

export function selectUnwarnedMemberIds(
  orphanMemberIds: readonly string[],
  warnedMemberIds: ReadonlySet<string>,
): string[] {
  return orphanMemberIds.filter((memberId) => !warnedMemberIds.has(memberId));
}

export interface EntrySheetSongSource {
  readonly title: string;
  readonly artist: string;
  readonly deezerAlbumId?: string | null;
  readonly sourceTracks: readonly CoverTile[];
  readonly durationSeconds?: number | null;
  readonly baseEnergy?: number | null;
  readonly defaultLineup: Lineup;
  readonly charts: EntrySheetSong['charts'];
}

export function toEntrySheetSong(song: EntrySheetSongSource): EntrySheetSong {
  return {
    title: song.title,
    artist: song.artist,
    deezerAlbumId: song.deezerAlbumId ?? null,
    sourceTracks: song.sourceTracks,
    durationSeconds: song.durationSeconds ?? null,
    baseEnergy: song.baseEnergy ?? null,
    defaultLineup: song.defaultLineup,
    charts: song.charts,
  };
}

export function restrictToVerticalAxis({
  transform,
}: Pick<DragModifierArgument, 'transform'>): Transform {
  return { ...transform, x: 0 };
}
