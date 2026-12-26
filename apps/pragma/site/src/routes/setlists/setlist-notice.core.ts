/** @Feature setlists */

import type { ParseKeys } from 'i18next';
import { z } from 'zod';
import { ApiError } from '../../lib/api.client';
import type { CopyFeedback } from '../../lib/copy-text.hook';
import { selectUnkeptFailureKey } from '../../lib/needs-network.utils';
import type { ExportRefusalCode } from '../../lib/queries/setlist-spotify-playlist.queries';

export type PlaylistOutcome =
  | { readonly kind: 'exported' }
  | { readonly kind: 'refused'; readonly error: unknown };

export interface SetlistNotice {
  readonly messageKey: ParseKeys;
  readonly role: 'status' | 'alert';
  readonly brand: 'spotify' | null;
}

const REFUSAL_KEY_BY_CODE = {
  'setlist-not-found': 'setlist.notFound',
  'spotify-not-connected': 'setlist.spotify.notConnected',
  'spotify-connection-expired': 'setlist.spotify.connectionExpired',
  'export-in-progress': 'setlist.spotify.exportInProgress',
  'no-song-on-spotify': 'setlist.spotify.noSong',
  'spotify-refused': 'setlist.spotify.refused',
} as const satisfies Readonly<Record<ExportRefusalCode, ParseKeys>>;

const refusalBodySchema = z.object({ error: z.string() });

function readRefusalCode(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  const body = refusalBodySchema.safeParse(error.body);
  return body.success ? body.data.error : null;
}

// @FollowsBlueprint core-error-to-key
export function selectExportRefusalKey(error: unknown): ParseKeys {
  const code = readRefusalCode(error);
  const known = Object.entries(REFUSAL_KEY_BY_CODE).find(([refusal]) => refusal === code);
  return selectUnkeptFailureKey(error, known?.[1] ?? 'setlist.spotify.refused');
}

function selectPlaylistNotice(messageKey: ParseKeys, role: SetlistNotice['role']): SetlistNotice {
  return { messageKey, role, brand: messageKey.startsWith('setlist.spotify.') ? 'spotify' : null };
}

// @FollowsBlueprint core-message-selection
export function selectSetlistNotice(
  copyFeedback: CopyFeedback,
  playlistOutcome: PlaylistOutcome | null,
): SetlistNotice | null {
  if (copyFeedback === 'copied')
    return { messageKey: 'setlist.orderCopied', role: 'status', brand: null };
  if (copyFeedback === 'failed')
    return { messageKey: 'setlist.failure.copyOrder', role: 'alert', brand: null };
  if (playlistOutcome === null) return null;
  return playlistOutcome.kind === 'exported'
    ? selectPlaylistNotice('setlist.spotify.exported', 'status')
    : selectPlaylistNotice(selectExportRefusalKey(playlistOutcome.error), 'alert');
}
