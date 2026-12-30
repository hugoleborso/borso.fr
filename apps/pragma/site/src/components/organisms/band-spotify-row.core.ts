/** @Feature band */

import type { ParseKeys } from 'i18next';
import type { SpotifyConnectionView } from '../../lib/queries/spotify.queries';

export interface BandSpotifyRowView {
  readonly accountName: string | null;
  readonly stateKey: ParseKeys | null;
  readonly actionKey: ParseKeys | null;
  readonly isCutOff: boolean;
  readonly isDisabled: boolean;
}

export interface BandSpotifyRowFacts {
  readonly connection: SpotifyConnectionView | undefined;
  readonly isOnline: boolean;
  readonly isStarting: boolean;
}

type RowWords = Pick<BandSpotifyRowView, 'stateKey' | 'actionKey'>;

const WORDS_BY_STATUS = {
  unavailable: { stateKey: 'band.spotify.unavailable', actionKey: null },
  none: { stateKey: null, actionKey: 'band.spotify.connect' },
  connected: { stateKey: null, actionKey: 'band.spotify.change' },
  expired: { stateKey: 'band.spotify.expired', actionKey: 'band.spotify.reconnect' },
} as const satisfies Readonly<Record<SpotifyConnectionView['status'], RowWords>>;

const NOT_READ_YET: RowWords = { stateKey: null, actionKey: null };

// @FollowsBlueprint core-view-projection
export function projectBandSpotifyRow(facts: BandSpotifyRowFacts): BandSpotifyRowView {
  const { connection, isOnline, isStarting } = facts;
  const words = connection === undefined ? NOT_READ_YET : WORDS_BY_STATUS[connection.status];
  const isCutOff = words.actionKey !== null && !isOnline;
  return {
    ...words,
    accountName: connection?.status === 'connected' ? connection.accountName : null,
    isCutOff,
    isDisabled: isCutOff || isStarting,
  };
}
