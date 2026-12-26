import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { listSongsNewestFirst } from './songs.repository';
import { lookUpSpotifyTrack, type SpotifyLookupOptions } from './spotify.adapter';
import type { SpotifyLookup } from './spotify.core';
import {
  type AnsweredSong,
  countLookups,
  listLookupTargets,
  LOOKUP_PASS_BUDGET_MILLISECONDS,
  type LookupCounts,
  type LookupTarget,
  selectNextBatch,
} from './spotify-lookup-pass.core';
import {
  hasRecordedSpotifyAnswer,
  recordSourceTrackAnswer,
} from './spotify-lookup-pass.repository';

export interface SpotifyLookupPass extends LookupCounts {
  readonly songs: readonly AnsweredSong[];
}

export interface SpotifyLookupPassParams {
  readonly firstSongIds: readonly string[];
  readonly now: Date;
  readonly options?: SpotifyLookupOptions;
}

async function recordAnswer(
  target: LookupTarget,
  lookup: SpotifyLookup,
  checkedAt: Date,
): Promise<AnsweredSong | null> {
  if (lookup.kind === 'unanswered') return null;
  const { songId, askedDeezerTrackId, isrcs } = target;
  const spotifyTrackId = lookup.kind === 'found' ? lookup.trackId : null;
  if (target.isSourceTrack) {
    const answer = { deezerTrackId: askedDeezerTrackId, isrcs, spotifyTrackId, checkedAt };
    const sourceTracks = await recordSourceTrackAnswer(songId, answer);
    if (sourceTracks === null) return null;
    return { id: songId, spotifyTrackId: null, spotifyCheckedAt: null, sourceTracks };
  }
  const answer = { songId, askedDeezerTrackId, spotifyTrackId, checkedAt };
  if (!(await hasRecordedSpotifyAnswer(answer))) return null;
  return { id: songId, spotifyTrackId, spotifyCheckedAt: checkedAt, sourceTracks: [] };
}

interface TargetAnswer {
  readonly target: LookupTarget;
  readonly lookup: SpotifyLookup;
}

async function recordWithoutRowConflicts(
  answers: readonly TargetAnswer[],
  checkedAt: Date,
): Promise<AnsweredSong[]> {
  const songs: AnsweredSong[] = [];
  for (const { target, lookup } of answers) {
    const song = await recordAnswer(target, lookup, checkedAt);
    if (song !== null) songs.push(song);
  }
  return songs;
}

// @FollowsBlueprint service-clock-injected
export async function runSpotifyLookupPass(
  params: SpotifyLookupPassParams,
): Promise<SpotifyLookupPass> {
  const { firstSongIds, now, options = {} } = params;
  const readClock = options.now ?? Date.now;
  const startedAt = readClock();
  const signal = AbortSignal.timeout(LOOKUP_PASS_BUDGET_MILLISECONDS);
  const queue = listLookupTargets(await listSongsNewestFirst(), firstSongIds);
  const lookups: SpotifyLookup[] = [];
  const answeredSongs = new Map<string, AnsweredSong>();
  const selectBatch = () =>
    selectNextBatch(queue, { lookups, elapsedMilliseconds: readClock() - startedAt });
  for (let batch = selectBatch(); batch.length > 0; batch = selectBatch()) {
    const answers = await Promise.all(
      batch.map(async (target) => ({
        target,
        lookup: await lookUpSpotifyTrack(target.isrcs, { ...options, signal }),
      })),
    );
    for (const song of await recordWithoutRowConflicts(answers, now)) {
      answeredSongs.set(song.id, song);
    }
    lookups.push(...answers.map((answer) => answer.lookup));
  }
  const counts = countLookups(lookups);
  addWideEventFields({
    'spotify_lookup.asked': counts.asked,
    'spotify_lookup.found': counts.found,
    'spotify_lookup.absent': counts.absent,
    'spotify_lookup.unanswered': counts.unanswered,
  });
  return { ...counts, songs: [...answeredSongs.values()] };
}
