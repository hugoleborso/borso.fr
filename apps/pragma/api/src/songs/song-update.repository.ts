import { and, type AnyColumn, eq, isNotNull, isNull, or, type SQL, sql } from 'drizzle-orm';
import { keepSpotifyAnswers, type SourceTrackInput } from '@domain/source-track.core';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import {
  isOwnTrackOnlySave,
  isSaveMergedWithStoredTracks,
  resolveSavedDuration,
} from './song-source-tracks.core';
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
};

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
export async function updateSong(id: string, updates: SongUpdateShape): Promise<SongRow | null> {
  const { sourceTracks, ...otherUpdates } = updates;
  if (!isSaveMergedWithStoredTracks(updates)) {
    return await writeSongWithin(getDatabase(), id, otherUpdates);
  }
  return await getDatabase().transaction(async (transaction) => {
    if (!(await didClaimSongWithin(transaction, id))) return null;
    const stored = await findSongByIdWithin(transaction, id);
    if (stored === null) return null;
    return await writeSongWithin(transaction, id, {
      ...otherUpdates,
      durationSeconds: resolveSavedDuration(
        { ...otherUpdates, sourceTracks: sourceTracks ?? stored.sourceTracks },
        stored,
      ),
      sourceTracks: sourceTracks && keepSpotifyAnswers(stored.sourceTracks, sourceTracks),
    });
  });
}
