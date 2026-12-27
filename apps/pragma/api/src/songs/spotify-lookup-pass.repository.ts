import { and, eq, isNull, sql } from 'drizzle-orm';
import type { SourceTrack } from '@domain/source-track.core';
import { getDatabase } from '../database/client';
import { findSongByIdWithin } from './song-row.repository';
import { didClaimSongWithin, holdsNoSourceTrack } from './song-update.repository';
import { songTable } from './songs.schema';
import { applySourceTrackAnswer, type SourceTrackAnswer } from './spotify-lookup-pass.core';

// @FollowsBlueprint repository-conditional-claim
export async function hasRecordedSpotifyAnswer(
  songId: string,
  answer: SourceTrackAnswer,
): Promise<boolean> {
  const recorded = await getDatabase()
    .update(songTable)
    .set({ spotifyTrackId: answer.spotifyTrackId, spotifyCheckedAt: answer.checkedAt })
    .where(
      and(
        eq(songTable.id, songId),
        isNull(songTable.spotifyCheckedAt),
        isNull(songTable.spotifyTrackId),
        holdsNoSourceTrack(),
        sql`${songTable.deezerTrackId} IS NOT DISTINCT FROM ${answer.deezerTrackId}`,
        eq(songTable.isrcs, JSON.stringify(answer.isrcs)),
      ),
    )
    .returning({ id: songTable.id });
  return recorded.length > 0;
}

// @FollowsBlueprint repository-conditional-claim
export async function recordSourceTrackAnswer(
  songId: string,
  answer: SourceTrackAnswer,
): Promise<SourceTrack[] | null> {
  return await getDatabase().transaction(async (transaction) => {
    if (!(await didClaimSongWithin(transaction, songId))) return null;
    const song = await findSongByIdWithin(transaction, songId);
    const answeredTracks = applySourceTrackAnswer(song?.sourceTracks ?? [], answer);
    if (answeredTracks === null) return null;
    await transaction
      .update(songTable)
      .set({ sourceTracks: JSON.stringify(answeredTracks) })
      .where(eq(songTable.id, songId));
    return answeredTracks;
  });
}
