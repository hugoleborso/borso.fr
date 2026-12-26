import { and, eq } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import type { SpotifyConnection } from './spotify-connection.core';
import { spotifyConnectionTable } from './spotify.schema';

const BAND_CONNECTION_ID = 1;

const READABLE_COLUMNS = {
  accountId: spotifyConnectionTable.accountId,
  accountName: spotifyConnectionTable.accountName,
  authorizedAt: spotifyConnectionTable.authorizedAt,
  refusedAt: spotifyConnectionTable.refusedAt,
};

export interface SpotifyConnectionSecret extends SpotifyConnection {
  readonly refreshToken: string;
}

// @FollowsBlueprint repository-query
export async function findConnection(): Promise<SpotifyConnection | null> {
  const rows = await getDatabase()
    .select(READABLE_COLUMNS)
    .from(spotifyConnectionTable)
    .where(eq(spotifyConnectionTable.id, BAND_CONNECTION_ID));
  return rows[0] ?? null;
}

export async function findConnectionSecret(): Promise<SpotifyConnectionSecret | null> {
  const rows = await getDatabase()
    .select({ ...READABLE_COLUMNS, refreshToken: spotifyConnectionTable.refreshToken })
    .from(spotifyConnectionTable)
    .where(eq(spotifyConnectionTable.id, BAND_CONNECTION_ID));
  return rows[0] ?? null;
}

export type ApprovedConnection = Omit<SpotifyConnectionSecret, 'refusedAt'>;

// @FollowsBlueprint repository-idempotent-upsert
export async function saveConnection(approved: ApprovedConnection): Promise<void> {
  const values = {
    accountId: approved.accountId,
    accountName: approved.accountName,
    refreshToken: approved.refreshToken,
    authorizedAt: approved.authorizedAt,
    refusedAt: null,
  };
  await getDatabase()
    .insert(spotifyConnectionTable)
    .values({ id: BAND_CONNECTION_ID, ...values })
    .onConflictDoUpdate({ target: spotifyConnectionTable.id, set: values });
}

function isStillHolding(refreshToken: string) {
  return and(
    eq(spotifyConnectionTable.id, BAND_CONNECTION_ID),
    eq(spotifyConnectionTable.refreshToken, refreshToken),
  );
}

// @FollowsBlueprint repository-conditional-claim
async function hasRotatedRefreshTokenWithin(
  executor: DatabaseExecutor,
  usedRefreshToken: string,
  refreshToken: string,
): Promise<boolean> {
  const rotated = await executor
    .update(spotifyConnectionTable)
    .set({ refreshToken })
    .where(isStillHolding(usedRefreshToken))
    .returning({ id: spotifyConnectionTable.id });
  return rotated.length > 0;
}

export async function hasRotatedRefreshToken(
  usedRefreshToken: string,
  refreshToken: string,
): Promise<boolean> {
  return await hasRotatedRefreshTokenWithin(getDatabase(), usedRefreshToken, refreshToken);
}

export async function hasMarkedRefused(
  usedRefreshToken: string,
  refusedAt: Date,
): Promise<boolean> {
  const marked = await getDatabase()
    .update(spotifyConnectionTable)
    .set({ refusedAt })
    .where(isStillHolding(usedRefreshToken))
    .returning({ id: spotifyConnectionTable.id });
  return marked.length > 0;
}
