import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { listSongsNewestFirst, type SongRow } from './songs.repository';
import { lookUpSpotifyTrack, type SpotifyLookupOptions } from './spotify.adapter';
import type { SpotifyLookup } from './spotify.core';
import {
  countLookups,
  listSongsToAsk,
  LOOKUP_PASS_BUDGET_MILLISECONDS,
  type LookupCounts,
  selectNextBatch,
} from './spotify-lookup-pass.core';
import { hasRecordedSpotifyAnswer } from './spotify-lookup-pass.repository';

export interface AnsweredSong {
  readonly id: string;
  readonly spotifyTrackId: string | null;
  readonly spotifyCheckedAt: Date;
}

export interface SpotifyLookupPass extends LookupCounts {
  readonly songs: readonly AnsweredSong[];
}

export interface SpotifyLookupPassParams {
  readonly firstSongIds: readonly string[];
  readonly now: Date;
  readonly options?: SpotifyLookupOptions;
}

async function recordAnswer(
  song: SongRow,
  lookup: SpotifyLookup,
  checkedAt: Date,
): Promise<AnsweredSong[]> {
  if (lookup.kind === 'unanswered') return [];
  const spotifyTrackId = lookup.kind === 'found' ? lookup.trackId : null;
  const isRecorded = await hasRecordedSpotifyAnswer({
    songId: song.id,
    askedDeezerTrackId: song.deezerTrackId,
    spotifyTrackId,
    checkedAt,
  });
  return isRecorded ? [{ id: song.id, spotifyTrackId, spotifyCheckedAt: checkedAt }] : [];
}

// @FollowsBlueprint service-clock-injected
export async function runSpotifyLookupPass(
  params: SpotifyLookupPassParams,
): Promise<SpotifyLookupPass> {
  const { firstSongIds, now, options = {} } = params;
  const readClock = options.now ?? Date.now;
  const startedAt = readClock();
  const signal = AbortSignal.timeout(LOOKUP_PASS_BUDGET_MILLISECONDS);
  const queue = listSongsToAsk(await listSongsNewestFirst(), firstSongIds);
  const lookups: SpotifyLookup[] = [];
  const songs: AnsweredSong[] = [];
  const selectBatch = () =>
    selectNextBatch(queue, { lookups, elapsedMilliseconds: readClock() - startedAt });
  for (let batch = selectBatch(); batch.length > 0; batch = selectBatch()) {
    const answers = await Promise.all(
      batch.map(async (song) => {
        const lookup = await lookUpSpotifyTrack(song.isrcs, { ...options, signal });
        return { lookup, recorded: await recordAnswer(song, lookup, now) };
      }),
    );
    lookups.push(...answers.map((answer) => answer.lookup));
    songs.push(...answers.flatMap((answer) => answer.recorded));
  }
  const counts = countLookups(lookups);
  addWideEventFields({
    'spotify_lookup.asked': counts.asked,
    'spotify_lookup.found': counts.found,
    'spotify_lookup.absent': counts.absent,
    'spotify_lookup.unanswered': counts.unanswered,
  });
  return { ...counts, songs };
}
