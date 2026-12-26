import { and, type AnyColumn, eq, isNotNull, isNull, or, type SQL, sql } from 'drizzle-orm';
import {
  isSaveMergedWithStoredTracks,
  keepSpotifyAnswers,
  resolveSavedDuration,
  type SourceTrackInput,
} from '@domain/source-track.core';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { refuseUnseenChange, type SeenValues } from '../helpers/persistence/seen-change.core';
import { isOwnTrackOnlySave, mergeSavedSourceTracks } from './song-source-tracks.core';
import {
  encodeUpdate,
  findSongByIdWithin,
  rowToSong,
  SONG_PROJECTION,
  type SongPersistedShape,
  type SongRow,
  type SongUpdateEncoded,
} from './song-row.repository';
import { songTable } from './songs.schema';

export type SongUpdateShape = Omit<SongPersistedShape, 'sourceTracks'> & {
  readonly sourceTracks?: readonly SourceTrackInput[] | undefined;
  readonly sourceTracksSeen?: readonly string[] | undefined;
  readonly seen?: SeenValues | undefined;
};

export type SongUpdateOutcome =
  | { readonly kind: 'written'; readonly song: SongRow; readonly isMerged: boolean }
  | { readonly kind: 'conflict' }
  | { readonly kind: 'missing' };

const MISSING: SongUpdateOutcome = { kind: 'missing' };

function describeWrite(song: SongRow | null, isMerged: boolean): SongUpdateOutcome {
  return song === null ? MISSING : { kind: 'written', song, isMerged };
}

function spotifyTrackOfTheStoredDeezerTrack(updates: SongPersistedShape): {
  readonly spotifyTrackId?: SQL;
} {
  if (updates.spotifyTrackId !== undefined || updates.deezerTrackId === undefined) return {};
  return {
    spotifyTrackId: sql`CASE WHEN ${songTable.deezerTrackId} IS DISTINCT FROM ${updates.deezerTrackId} THEN NULL ELSE ${songTable.spotifyTrackId} END`,
  };
}

function movesColumn(column: AnyColumn, written: string | null | undefined): SQL | undefined {
  return written === undefined ? undefined : sql`${column} IS DISTINCT FROM ${written}`;
}

function dateOfTheStoredSpotifyAnswer(encoded: SongUpdateEncoded): {
  readonly spotifyCheckedAt?: SQL;
} {
  const isAnswerOutdated = or(
    movesColumn(songTable.deezerTrackId, encoded.deezerTrackId),
    movesColumn(songTable.isrcs, encoded.isrcs),
    encoded.spotifyTrackId === null ? isNotNull(songTable.spotifyTrackId) : undefined,
  );
  if (encoded.spotifyCheckedAt !== undefined || isAnswerOutdated === undefined) return {};
  return {
    spotifyCheckedAt: sql`CASE WHEN ${isAnswerOutdated} THEN NULL ELSE ${songTable.spotifyCheckedAt} END`,
  };
}

export function holdsNoSourceTrack(): SQL | undefined {
  return or(isNull(songTable.sourceTracks), eq(songTable.sourceTracks, '[]'));
}

async function writeSongWithin(
  executor: DatabaseExecutor,
  id: string,
  updates: SongPersistedShape,
): Promise<SongRow | null> {
  const encoded = encodeUpdate(updates);
  const isSourcedSongRefused = isOwnTrackOnlySave(updates);
  const [row] = await executor
    .update(songTable)
    .set({
      ...encoded,
      ...spotifyTrackOfTheStoredDeezerTrack(updates),
      ...dateOfTheStoredSpotifyAnswer(encoded),
    })
    .where(and(eq(songTable.id, id), isSourcedSongRefused ? holdsNoSourceTrack() : undefined))
    .returning(SONG_PROJECTION);
  return row === undefined ? null : rowToSong(row);
}

export async function didClaimSongWithin(
  executor: DatabaseExecutor,
  songId: string,
): Promise<boolean> {
  const claimed = await executor
    .update(songTable)
    .set({ title: sql`${songTable.title}` })
    .where(eq(songTable.id, songId))
    .returning({ id: songTable.id });
  return claimed.length > 0;
}

// @FollowsBlueprint repository-conditional-claim
export async function updateSong(id: string, updates: SongUpdateShape): Promise<SongUpdateOutcome> {
  const { sourceTracks: _written, sourceTracksSeen: _seenTracks, seen, ...otherUpdates } = updates;
  if (!isSaveMergedWithStoredTracks(updates) && seen === undefined) {
    return describeWrite(await writeSongWithin(getDatabase(), id, otherUpdates), false);
  }
  return await getDatabase().transaction(async (transaction) => {
    if (!(await didClaimSongWithin(transaction, id))) return MISSING;
    const stored = await findSongByIdWithin(transaction, id);
    if (stored === null) return MISSING;
    refuseUnseenChange(seen, otherUpdates, stored);
    const merge = mergeSavedSourceTracks(updates, stored);
    if (merge.kind === 'conflict') return merge;
    const song = await writeSongWithin(transaction, id, {
      ...otherUpdates,
      durationSeconds: resolveSavedDuration(
        { ...otherUpdates, sourceTracks: merge.tracks ?? stored.sourceTracks },
        stored,
      ),
      sourceTracks: merge.tracks && keepSpotifyAnswers(stored.sourceTracks, merge.tracks),
    });
    return describeWrite(song, merge.isMerged);
  });
}
