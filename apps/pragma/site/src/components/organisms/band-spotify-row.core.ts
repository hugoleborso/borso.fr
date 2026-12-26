/** @Feature band */

import type { ParseKeys } from 'i18next';
import type { SpotifyConnectionView } from '../../lib/queries/spotify.queries';

export interface BandSpotifyRowView {
  readonly accountName: string | null;
  readonly stateKey: ParseKeys | null;
  readonly actionKey: ParseKeys | null;
}

type RowWords = Omit<BandSpotifyRowView, 'accountName'>;

const WORDS_BY_STATUS = {
  unavailable: { stateKey: 'band.spotify.unavailable', actionKey: null },
  none: { stateKey: null, actionKey: 'band.spotify.connect' },
  connected: { stateKey: null, actionKey: 'band.spotify.change' },
  expired: { stateKey: 'band.spotify.expired', actionKey: 'band.spotify.reconnect' },
} as const satisfies Readonly<Record<SpotifyConnectionView['status'], RowWords>>;

const NOT_READ_YET: BandSpotifyRowView = { accountName: null, stateKey: null, actionKey: null };

// @FollowsBlueprint core-view-projection
export function projectBandSpotifyRow(
  connection: SpotifyConnectionView | undefined,
): BandSpotifyRowView {
  if (connection === undefined) return NOT_READ_YET;
  return {
    ...WORDS_BY_STATUS[connection.status],
    accountName: connection.status === 'connected' ? connection.accountName : null,
  };
}
