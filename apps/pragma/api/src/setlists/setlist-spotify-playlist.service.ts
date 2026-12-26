import { selectSetlistDisplayName } from '@domain/setlist-name.core';
import { selectPlaylistAction, type SetlistSpotifyPlaylist } from '@domain/spotify-playlist.core';
import {
  reportTaggedFailure,
  type TaggedFailure,
} from '../helpers/observability/error-reporting.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { getSongs } from '../songs/songs.service';
import { type AnsweredSong, listLookupTargets } from '../songs/spotify-lookup-pass.core';
import { runSpotifyLookupPass } from '../songs/spotify-lookup-pass.service';
import { openConnectionAccess, type SpotifyOptions } from '../spotify/spotify-access.service';
import {
  addPlaylistItems,
  createPlaylist,
  renamePlaylist,
  replacePlaylistItems,
} from '../spotify/spotify-account.adapter';
import { listEntries } from './setlist-entry.repository';
import {
  chunkTrackUris,
  listAnsweredSongs,
  projectPlaylistContent,
} from './setlist-spotify-playlist.core';
import {
  hasClaimedPlaylistCreation,
  releasePlaylistClaim,
  settleCreatedPlaylist,
  settleUpdatedPlaylist,
} from './setlist-spotify-playlist.repository';
import { findSetlistById, type SetlistRow } from './setlists.repository';
import { projectSetlist, type Setlist } from './setlists.core';

const API_TIMEOUT_MILLISECONDS = 20_000;
const LAST_WRITES_MILLISECONDS = 2_000;
const EXPORT_BUDGET_MILLISECONDS = API_TIMEOUT_MILLISECONDS - LAST_WRITES_MILLISECONDS;
const CLAIM_LIFETIME_MILLISECONDS = API_TIMEOUT_MILLISECONDS;

export interface ExportSetlistParams {
  readonly setlistId: string;
  readonly untitledName: string;
  readonly now: Date;
  readonly options: SpotifyOptions;
  readonly reportFailure: ((failure: TaggedFailure) => void) | undefined;
}

type RefusedStep = 'connection' | 'lookup' | 'playlist';

type ExportRefusal =
  | { readonly kind: 'setlist-not-found' }
  | { readonly kind: 'spotify-not-connected' }
  | { readonly kind: 'spotify-connection-expired' }
  | { readonly kind: 'export-in-progress' }
  | { readonly kind: 'no-song-on-spotify' }
  | { readonly kind: 'spotify-refused'; readonly step: RefusedStep };

export type SetlistExport =
  | { readonly kind: 'ok'; readonly setlist: Setlist<SetlistRow>; readonly songs: AnsweredSong[] }
  | ExportRefusal;

interface PlaylistWriteContext {
  readonly setlistId: string;
  readonly name: string;
  readonly now: Date;
  readonly trackUris: readonly string[];
  readonly accountId: string;
  readonly accessToken: string;
  readonly options: SpotifyOptions;
}

type PlaylistWriteOutcome =
  | { readonly kind: 'written'; readonly action: 'created' | 'updated' }
  | ExportRefusal;

const PLAYLIST_REFUSED = { kind: 'spotify-refused', step: 'playlist' } as const;

async function hasFilledPlaylist(
  playlistId: string,
  context: PlaylistWriteContext,
): Promise<boolean> {
  const { accessToken, options } = context;
  for (const [index, trackUris] of chunkTrackUris(context.trackUris).entries()) {
    const writeItems = index === 0 ? replacePlaylistItems : addPlaylistItems;
    const written = await writeItems({ playlistId, trackUris }, accessToken, options);
    if (written.kind !== 'ok') return false;
  }
  return true;
}

async function createFilledPlaylist(context: PlaylistWriteContext): Promise<string | null> {
  const created = await createPlaylist(context.name, context.accessToken, context.options);
  if (created.kind === 'refused') return null;
  return (await hasFilledPlaylist(created.playlistId, context)) ? created.playlistId : null;
}

async function createOnce(
  context: PlaylistWriteContext,
  deadPlaylistId: string | null,
): Promise<PlaylistWriteOutcome> {
  const { setlistId, accountId, now } = context;
  const claim = { setlistId, claimedAt: now };
  const staleBefore = new Date(now.getTime() - CLAIM_LIFETIME_MILLISECONDS);
  const isClaimed = await hasClaimedPlaylistCreation({
    ...claim,
    accountId,
    deadPlaylistId,
    staleBefore,
  });
  if (!isClaimed) return { kind: 'export-in-progress' };
  const playlistId = await createFilledPlaylist(context);
  if (playlistId === null) {
    await releasePlaylistClaim(claim);
    return PLAYLIST_REFUSED;
  }
  await settleCreatedPlaylist(claim, { id: playlistId, accountId });
  return { kind: 'written', action: 'created' };
}

async function writePlaylist(
  playlist: SetlistSpotifyPlaylist | null,
  context: PlaylistWriteContext,
): Promise<PlaylistWriteOutcome> {
  if (playlist === null || selectPlaylistAction(playlist, context) === 'create') {
    return await createOnce(context, null);
  }
  const { setlistId, name, now, accessToken, options } = context;
  const renamed = await renamePlaylist({ id: playlist.id, name }, accessToken, options);
  if (renamed.kind === 'gone') return await createOnce(context, playlist.id);
  if (renamed.kind === 'refused') return PLAYLIST_REFUSED;
  if (!(await hasFilledPlaylist(playlist.id, context))) return PLAYLIST_REFUSED;
  await settleUpdatedPlaylist(setlistId, playlist.id, now);
  return { kind: 'written', action: 'updated' };
}

type PlaylistPreparation =
  | {
      readonly kind: 'ready';
      readonly trackUris: readonly string[];
      readonly songs: AnsweredSong[];
    }
  | ExportRefusal;

async function preparePlaylist(
  setlistId: string,
  now: Date,
  options: SpotifyOptions,
): Promise<PlaylistPreparation> {
  const setlistEntries = await listEntries(setlistId);
  const songIds = new Set(setlistEntries.map((entry) => entry.songId));
  await runSpotifyLookupPass({ firstSongIds: [...songIds], now, options });
  const songs = await getSongs();
  const setlistSongs = songs.filter((song) => songIds.has(song.id));
  if (listLookupTargets(setlistSongs, []).length > 0)
    return { kind: 'spotify-refused', step: 'lookup' };
  const { trackUris, missingCount } = projectPlaylistContent(setlistEntries, songs);
  addWideEventFields({
    'spotify_playlist.track_count': trackUris.length,
    'spotify_playlist.missing_count': missingCount,
  });
  if (trackUris.length === 0) return { kind: 'no-song-on-spotify' };
  return { kind: 'ready', trackUris, songs: listAnsweredSongs(songs) };
}

async function exportWithinBudget(params: ExportSetlistParams): Promise<SetlistExport> {
  const { setlistId, untitledName, now } = params;
  const options = { ...params.options, signal: AbortSignal.timeout(EXPORT_BUDGET_MILLISECONDS) };
  const setlist = await findSetlistById(setlistId);
  if (setlist === null) return { kind: 'setlist-not-found' };
  const name = selectSetlistDisplayName(setlist.name, untitledName);
  const access = await openConnectionAccess({ now, options });
  if (access.kind === 'spotify-refused') return { kind: access.kind, step: 'connection' };
  if (access.kind !== 'open') return access;
  const prepared = await preparePlaylist(setlistId, now, options);
  if (prepared.kind !== 'ready') return prepared;
  const { trackUris, songs } = prepared;
  const { accountId, accessToken } = access;
  const context = { setlistId, name, now, trackUris, accountId, accessToken, options };
  const written = await writePlaylist(projectSetlist(setlist).spotifyPlaylist, context);
  if (written.kind !== 'written') return written;
  addWideEventFields({ 'spotify_playlist.action': written.action });
  const exported = await findSetlistById(setlistId);
  return exported === null
    ? { kind: 'setlist-not-found' }
    : { kind: 'ok', setlist: projectSetlist(exported), songs };
}

// @FollowsBlueprint service-orchestration
export async function exportSetlistToSpotify(params: ExportSetlistParams): Promise<SetlistExport> {
  addWideEventFields({ 'setlist.id': params.setlistId });
  const outcome = await exportWithinBudget(params);
  if (outcome.kind !== 'spotify-refused') return outcome;
  addWideEventFields({ 'spotify_playlist.refused_step': outcome.step });
  const reportFailure = params.reportFailure ?? reportTaggedFailure;
  reportFailure({ name: outcome.kind, tags: { step: outcome.step } });
  return outcome;
}
