import {
  isSaveMergedWithStoredTracks,
  keepSpotifyAnswers,
  resolveSavedDuration,
} from '@domain/source-track.core';
import { addWideEventFields } from '@borso/shared/observability/wide-event';
import { refuseUnseenChange } from '@borso/shared/persistence/database/seen-change';
import { findSongByIdWithin, type SongRow } from './song-row.repository';
import { mergeSavedSourceTracks } from './song-source-tracks.core';
import {
  didClaimSongWithin,
  runInOneSongUpdateTransaction,
  type SongUpdateShape,
  writeSong,
  writeSongWithin,
} from './song-update.repository';

export type SongUpdateOutcome =
  | { readonly kind: 'written'; readonly song: SongRow; readonly isMerged: boolean }
  | { readonly kind: 'conflict'; readonly isMerged: false }
  | { readonly kind: 'missing' };

const MISSING: SongUpdateOutcome = { kind: 'missing' };

function describeWrite(song: SongRow | null, isMerged: boolean): SongUpdateOutcome {
  return song === null ? MISSING : { kind: 'written', song, isMerged };
}

// @FollowsBlueprint service-orchestration
export async function updateSong(id: string, updates: SongUpdateShape): Promise<SongUpdateOutcome> {
  const { sourceTracks: _written, sourceTracksSeen: _seenTracks, seen, ...otherUpdates } = updates;
  addWideEventFields({ 'song.id': id });
  if (!isSaveMergedWithStoredTracks(updates) && seen === undefined) {
    return describeWrite(await writeSong(id, otherUpdates), false);
  }
  return await runInOneSongUpdateTransaction(async (executor) => {
    if (!(await didClaimSongWithin(executor, id))) return MISSING;
    const stored = await findSongByIdWithin(executor, id);
    if (stored === null) return MISSING;
    refuseUnseenChange(seen, otherUpdates, stored);
    const merge = mergeSavedSourceTracks(updates, stored);
    if (merge.kind === 'conflict') return { kind: 'conflict', isMerged: false };
    const song = await writeSongWithin(executor, id, {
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
