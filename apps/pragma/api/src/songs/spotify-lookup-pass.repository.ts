import { and, eq, isNull, sql } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import { songTable } from './songs.schema';

export interface SpotifyAnswerWrite {
  readonly songId: string;
  readonly askedDeezerTrackId: string | null;
  readonly spotifyTrackId: string | null;
  readonly checkedAt: Date;
}

// @FollowsBlueprint repository-conditional-claim
export async function hasRecordedSpotifyAnswer(answer: SpotifyAnswerWrite): Promise<boolean> {
  const recorded = await getDatabase()
    .update(songTable)
    .set({ spotifyTrackId: answer.spotifyTrackId, spotifyCheckedAt: answer.checkedAt })
    .where(
      and(
        eq(songTable.id, answer.songId),
        isNull(songTable.spotifyCheckedAt),
        isNull(songTable.spotifyTrackId),
        sql`${songTable.deezerTrackId} IS NOT DISTINCT FROM ${answer.askedDeezerTrackId}`,
      ),
    )
    .returning({ id: songTable.id });
  return recorded.length > 0;
}
