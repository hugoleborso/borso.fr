import { readDeezerTrackPreview } from './deezer.adapter';
import { findSongById } from './songs.repository';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export type SongPreviewOutcome =
  | { kind: 'ok'; previewUrl: string | null }
  | { kind: 'not-found' }
  | { kind: 'unavailable' };

// @FollowsBlueprint service-orchestration
export async function readSongPreview(id: string): Promise<SongPreviewOutcome> {
  addWideEventFields({ 'song.id': id });
  const song = await findSongById(id);
  if (song === null) return { kind: 'not-found' };
  addWideEventFields({ 'song.has_deezer_track': song.deezerTrackId !== null });
  if (song.deezerTrackId === null) return { kind: 'ok', previewUrl: null };
  return await readDeezerTrackPreview(song.deezerTrackId);
}
