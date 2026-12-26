import { CATALOGUE_SONG_FIELDS } from '@domain/song-origin.core';
import type { z } from 'zod';
import type { DatabaseExecutor } from '../database/client';
import { collapseTracksOfOneSong, type ExternalSongHit } from './deezer.core';
import { readDeezerTrack, searchExternal, type SearchExternalOptions } from './deezer.adapter';
import { findCatalogueMatch } from './song-identity.core';
import { lookUpSpotifyTrack, type SpotifyLookupOptions } from './spotify.adapter';
import { applySpotifyLookup, type DatedSpotifyTrack } from './spotify.core';
import type { DeletionOutcome } from '../helpers/persistence/deletion.core';
import { isLostInsertRace, isUniqueViolation } from '../helpers/persistence/unique-violation.core';
import { notifyBand, type WriteActor } from '../notifications/notifications.service';
import { deleteAudioOfDeletedSong } from '../takes/takes.service';
import { suggestedSongInput } from './suggested-song.core';
import { hasLineupChanged } from './song-lineup.core';
import { isDurationTyped } from '@domain/source-track.core';
import { clearOwnTrackOfSourcedSave, isOwnTrackOnlySave } from './song-source-tracks.core';
import { valuesFromCreate } from './song-values.core';
export type { SongRow } from './song-row.repository';
export { findSongById } from './songs.repository';
export { findSongByIdWithin } from './song-row.repository';
export { didClaimSongWithin } from './song-update.repository';
// @FollowsBlueprint service-facade-reexport
export { readSpotifyCredentials } from './spotify.adapter';
import { readSongMasteryForTool } from '../mastery/mastery.service';
export { writeMasteryOverride } from '../mastery/mastery.service';
export {
  buildSeenUpdate,
  confirmUpdate,
  defineDeletion,
  defineTool,
  pageItems,
  parseToolFields,
  type ToolActor,
  type ToolAnswer,
} from '../mcp/mcp.service';
import { pickReference, resolveReference } from '../mcp/mcp.service';
import { readLineupNames } from '../instruments/instruments.service';
import {
  listSongCandidates,
  projectSongForTool,
  type SongFilter,
  type SongSummary,
  summarizeSongs,
} from './song-tool.core';
import {
  deleteSongWithCascade,
  findSongByDeezerTrackId,
  findSongById,
  insertSong,
  insertSongWithin,
  listSongsNewestFirst,
} from './songs.repository';
import type { SongRow } from './song-row.repository';
import { type SongUpdateOutcome, updateSong } from './song-update.repository';
import { songCreateInputSchema, type songUpdateInputSchema } from './songs.schema';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { hasAnyField } from '../helpers/persistence/partial-update.utils';
export { buildSongCreate, buildSongUpdate } from './song-tool-input.service';

type SongMasteryToolView = Awaited<ReturnType<typeof readSongMasteryForTool>>;

export type SongToolView = ReturnType<typeof projectSongForTool> & {
  readonly mastery: SongMasteryToolView['overrides'];
  readonly masteryHistory: SongMasteryToolView['history'];
};

type SongCreateInput = z.infer<typeof songCreateInputSchema>;
type SongUpdateInput = z.infer<typeof songUpdateInputSchema>;

type SpotifyAnswerDate = Pick<DatedSpotifyTrack, 'spotifyCheckedAt'>;

interface SpotifyResolvable {
  readonly spotifyTrackId?: string | null;
  readonly isrcs?: readonly string[];
}

export async function getSongs(): Promise<SongRow[]> {
  const songs = await listSongsNewestFirst();
  addWideEventFields({ 'song.listed': songs.length });
  return songs;
}

async function withResolvedSpotifyTrack<Input extends SpotifyResolvable>(
  input: Input,
  options: SpotifyLookupOptions,
): Promise<Input & SpotifyAnswerDate> {
  if (input.spotifyTrackId != null) return input;
  if (input.isrcs === undefined || input.isrcs.length === 0) return input;
  const lookup = await lookUpSpotifyTrack(input.isrcs, options);
  const checkedAt = new Date((options.now ?? Date.now)());
  return { ...input, ...applySpotifyLookup(lookup, checkedAt) };
}

export interface DeezerTrackTaken {
  readonly kind: 'deezer-track-taken';
  readonly holder: SongRow;
}

export type SongCreateOutcome = { kind: 'ok'; song: SongRow } | DeezerTrackTaken;

async function refuseTakenDeezerTrack(
  error: unknown,
  deezerTrackId: string | null | undefined,
  writtenSongId: string | null,
): Promise<DeezerTrackTaken> {
  if (!isUniqueViolation(error) || deezerTrackId == null) throw error;
  const holder = await findSongByDeezerTrackId(deezerTrackId);
  if (holder === null || holder.id === writtenSongId) throw error;
  addWideEventFields({ 'song.track_holder_id': holder.id });
  return { kind: 'deezer-track-taken', holder };
}

type SongInsertOutcome =
  | { readonly kind: 'ok'; readonly song: SongRow; readonly isNew: boolean }
  | DeezerTrackTaken;

export async function insertSongWithoutNotice(
  input: SongCreateInput,
  options: SpotifyLookupOptions = {},
): Promise<SongInsertOutcome> {
  const values = valuesFromCreate(
    await withResolvedSpotifyTrack(clearOwnTrackOfSourcedSave(input), options),
  );
  try {
    const { row: song, isNew } = await insertSong(values);
    addWideEventFields({ 'song.id': song.id, 'song.origin': song.origin });
    return { kind: 'ok', song, isNew };
  } catch (error) {
    const taken = await refuseTakenDeezerTrack(error, values.deezerTrackId, null);
    const isSameCreate = taken.holder.id === values.id;
    return isSameCreate ? { kind: 'ok', song: taken.holder, isNew: false } : taken;
  }
}

function recordSourceTracks(song: SongRow): void {
  addWideEventFields({
    'song.source_track_count': song.sourceTracks.length,
    'song.duration_typed': isDurationTyped(song.durationSeconds, song.sourceTracks),
  });
}

// @FollowsBlueprint service-orchestration
export async function createSong(
  input: SongCreateInput,
  actor: WriteActor,
  options: SpotifyLookupOptions = {},
): Promise<SongCreateOutcome> {
  const outcome = await insertSongWithoutNotice(input, options);
  if (outcome.kind !== 'ok') return outcome;
  const { song, isNew } = outcome;
  recordSourceTracks(song);
  if (!isNew) return { kind: 'ok', song };
  await notifyBand({
    kind: 'song-created',
    actorMemberId: actor.memberId,
    songId: song.id,
    songTitle: song.title,
  });
  return { kind: 'ok', song };
}

export async function createCatalogueSongWithin(
  executor: DatabaseExecutor,
  song: { readonly id: string | undefined; readonly title: string },
): Promise<SongRow> {
  const input = songCreateInputSchema.parse({ ...song, ...CATALOGUE_SONG_FIELDS });
  return await insertSongWithin(executor, valuesFromCreate(input));
}

async function notifyIfLineupChanged(
  previous: SongRow | null,
  song: SongRow,
  actor: WriteActor,
): Promise<void> {
  if (previous === null || !hasLineupChanged(previous.defaultLineup, song.defaultLineup)) return;
  await notifyBand({
    kind: 'song-lineup-changed',
    actorMemberId: actor.memberId,
    songId: song.id,
    songTitle: song.title,
  });
}

type SongPatchOutcome =
  | { readonly kind: 'ok'; readonly song: SongRow }
  | { readonly kind: 'empty' }
  | { readonly kind: 'not-found' }
  | { readonly kind: 'holds-source-tracks' }
  | { readonly kind: 'source-tracks-conflict' }
  | DeezerTrackTaken;

async function explainUnwrittenSong(id: string, input: SongUpdateInput): Promise<SongPatchOutcome> {
  const isRefusedOwnTrack = isOwnTrackOnlySave(input) && (await findSongById(id)) !== null;
  return { kind: isRefusedOwnTrack ? 'holds-source-tracks' : 'not-found' };
}

// @FollowsBlueprint service-crud-update
export async function patchSong(
  id: string,
  input: SongUpdateInput,
  actor: WriteActor,
  options: SpotifyLookupOptions = {},
): Promise<SongPatchOutcome> {
  addWideEventFields({ 'song.id': id, 'song.changed': Object.keys(input) });
  if (!hasAnyField(input)) return { kind: 'empty' };
  const previous = input.defaultLineup === undefined ? null : await findSongById(id);
  let write: SongUpdateOutcome;
  try {
    const save = clearOwnTrackOfSourcedSave(input);
    write = await updateSong(id, await withResolvedSpotifyTrack(save, options));
  } catch (error) {
    return await refuseTakenDeezerTrack(error, input.deezerTrackId, id);
  }
  if (write.kind === 'missing') return await explainUnwrittenSong(id, input);
  addWideEventFields({
    'song.source_tracks_merged': write.kind === 'written' && write.isMerged,
    'song.source_tracks_conflict': write.kind === 'conflict',
  });
  if (write.kind === 'conflict') return { kind: 'source-tracks-conflict' };
  const { song } = write;
  recordSourceTracks(song);
  await notifyIfLineupChanged(previous, song, actor);
  return { kind: 'ok', song };
}

export async function resolveSongId(reference: string): Promise<string> {
  return await resolveReference('song', reference, async () =>
    listSongCandidates(await getSongs()),
  );
}

export async function resolveSongIds(references: readonly string[]): Promise<string[]> {
  const candidates = listSongCandidates(await getSongs());
  return references.map((reference) => pickReference('song', candidates, reference));
}

export async function listSongsForTool(filter: SongFilter): Promise<SongSummary[]> {
  return summarizeSongs(await getSongs(), filter);
}

export async function readSongForTool(
  reference: string,
  isDetailed: boolean,
): Promise<SongToolView | null> {
  const id = await resolveSongId(reference);
  const [song, names, mastery] = await Promise.all([
    findSongById(id),
    readLineupNames(),
    readSongMasteryForTool(id, isDetailed),
  ]);
  if (song === null) return null;
  return {
    ...projectSongForTool(song, names, isDetailed),
    mastery: mastery.overrides,
    masteryHistory: mastery.history,
  };
}

export async function removeSong(id: string): Promise<DeletionOutcome> {
  addWideEventFields({ 'song.id': id });
  const deletion = await deleteSongWithCascade(id);
  await deleteAudioOfDeletedSong(deletion.takeObjectKeys);
  return deletion.outcome;
}

export type SongSearchOutcome = { kind: 'ok'; hits: ExternalSongHit[] } | { kind: 'unavailable' };

export async function searchExternalSongs(
  query: string,
  options: SearchExternalOptions = {},
): Promise<SongSearchOutcome> {
  return await searchExternal(query, options);
}

export type AudienceSearchOutcome =
  | { kind: 'ok'; hits: ExternalSongHit[] }
  | { kind: 'unavailable' };

// @FollowsBlueprint service-orchestration
export async function searchAudienceSongs(
  query: string,
  options: SearchExternalOptions = {},
): Promise<AudienceSearchOutcome> {
  const outcome = await searchExternal(query, options);
  if (outcome.kind === 'unavailable') return { kind: 'unavailable' };
  return { kind: 'ok', hits: collapseTracksOfOneSong(outcome.hits) };
}

async function insertSuggestedSong(track: ExternalSongHit): Promise<SongInsertOutcome> {
  return await insertSongWithoutNotice(suggestedSongInput(track));
}

async function importSuggestedSong(track: ExternalSongHit): Promise<SongRow> {
  try {
    const outcome = await insertSuggestedSong(track);
    return outcome.kind === 'ok' ? outcome.song : outcome.holder;
  } catch (error) {
    if (!isLostInsertRace(error)) throw error;
    const winner = await findSongByDeezerTrackId(track.deezerTrackId);
    if (winner === null) throw error;
    return winner;
  }
}

export type TrackResolution =
  | { kind: 'ok'; song: SongRow }
  | { kind: 'unknown' }
  | { kind: 'unavailable' };

export { readDeezerTrack } from './deezer.adapter';
export type { ExternalSongHit } from './deezer.core';

export async function findOrImportSuggestedSongWithin(
  executor: DatabaseExecutor,
  track: ExternalSongHit,
): Promise<SongRow> {
  const known = findCatalogueMatch(await getSongs(), track);
  if (known !== null) return known;
  const input = await withResolvedSpotifyTrack(suggestedSongInput(track), {});
  return await insertSongWithin(executor, valuesFromCreate(input));
}

// @FollowsBlueprint service-orchestration
export async function resolveCatalogueSongForTrack(trackId: string): Promise<TrackResolution> {
  const read = await readDeezerTrack(trackId);
  if (read.kind === 'unavailable') return { kind: 'unavailable' };
  if (read.kind === 'unknown') return { kind: 'unknown' };
  const known = findCatalogueMatch(await getSongs(), read.track);
  if (known !== null) return { kind: 'ok', song: known };
  return { kind: 'ok', song: await importSuggestedSong(read.track) };
}
