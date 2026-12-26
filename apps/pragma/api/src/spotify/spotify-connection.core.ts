const DAY_IN_MILLIS = 24 * 60 * 60 * 1000;
const DAYS_FROM_APPROVAL_TO_EXPIRY = 180;
const APPROVAL_LIFETIME_MILLIS = DAYS_FROM_APPROVAL_TO_EXPIRY * DAY_IN_MILLIS;

export type SpotifyConnectionStatus = 'unavailable' | 'none' | 'connected' | 'expired';

export interface SpotifyConnection {
  readonly accountId: string;
  readonly accountName: string | null;
  readonly authorizedAt: Date;
  readonly refusedAt: Date | null;
}

export interface SpotifyConnectionFacts {
  readonly canReachSpotify: boolean;
  readonly connection: SpotifyConnection | null;
  readonly now: Date;
}

/**
 * @FollowsBlueprint core-decision
 * @DependsOnExternal spotify
 */
export function isConnectionExpired(connection: SpotifyConnection, now: Date): boolean {
  if (connection.refusedAt !== null) return true;
  return now.getTime() - connection.authorizedAt.getTime() >= APPROVAL_LIFETIME_MILLIS;
}

// @FollowsBlueprint core-decision
export function selectConnectionStatus(facts: SpotifyConnectionFacts): SpotifyConnectionStatus {
  if (!facts.canReachSpotify) return 'unavailable';
  if (facts.connection === null) return 'none';
  return isConnectionExpired(facts.connection, facts.now) ? 'expired' : 'connected';
}

export interface SpotifyConnectionView {
  readonly status: SpotifyConnectionStatus;
  readonly accountId: string | null;
  readonly accountName: string | null;
}

// @FollowsBlueprint core-projection
export function projectConnectionView(facts: SpotifyConnectionFacts): SpotifyConnectionView {
  return {
    status: selectConnectionStatus(facts),
    accountId: facts.connection?.accountId ?? null,
    accountName: facts.connection?.accountName ?? null,
  };
}

export function hasAccountChanged(
  previous: Pick<SpotifyConnection, 'accountId'> | null,
  accountId: string,
): boolean {
  return previous !== null && previous.accountId !== accountId;
}
