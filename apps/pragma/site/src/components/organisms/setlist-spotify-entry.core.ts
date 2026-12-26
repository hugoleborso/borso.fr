/** @Feature setlists */

import { selectPlaylistAction, type SetlistSpotifyPlaylist } from '@domain/spotify-playlist.core';
import type { ParseKeys } from 'i18next';
import type { SpotifyConnectionView } from '../../lib/queries/spotify.queries';

export interface SetlistSpotifyEntry {
  readonly labelKey: ParseKeys;
  readonly hintKey: ParseKeys | null;
  readonly canExport: boolean;
}

export interface SetlistSpotifyEntryInput {
  readonly connection: SpotifyConnectionView | undefined;
  readonly playlist: SetlistSpotifyPlaylist | null;
  readonly isExporting: boolean;
}

const LABEL_KEY_BY_ACTION = {
  create: 'setlist.spotify.create',
  update: 'setlist.spotify.update',
} as const;

const NOT_READ_YET: SetlistSpotifyEntry = {
  labelKey: 'setlist.spotify.playlist',
  hintKey: null,
  canExport: false,
};
const NOT_CONNECTED: SetlistSpotifyEntry = {
  ...NOT_READ_YET,
  hintKey: 'setlist.spotify.whereToConnect',
};

// @FollowsBlueprint core-view-intent
export function selectSetlistSpotifyEntry({
  connection,
  playlist,
  isExporting,
}: SetlistSpotifyEntryInput): SetlistSpotifyEntry {
  if (connection === undefined) return NOT_READ_YET;
  if (connection.status !== 'connected') return NOT_CONNECTED;
  const labelKey = LABEL_KEY_BY_ACTION[selectPlaylistAction(playlist, connection)];
  return { labelKey, hintKey: null, canExport: !isExporting };
}
