import { and, eq, isNull, lt, or, sql } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { setlistTable } from './setlists.schema';

export interface PlaylistClaim {
  readonly setlistId: string;
  readonly claimedAt: Date;
}

export interface PlaylistClaimRequest extends PlaylistClaim {
  readonly accountId: string;
  readonly deadPlaylistId: string | null;
  readonly staleBefore: Date;
}

// @FollowsBlueprint repository-conditional-claim
async function hasClaimedPlaylistCreationWithin(
  executor: DatabaseExecutor,
  request: PlaylistClaimRequest,
): Promise<boolean> {
  const { setlistId, claimedAt, accountId, deadPlaylistId, staleBefore } = request;
  const claimed = await executor
    .update(setlistTable)
    .set({ spotifyPlaylistClaimedAt: claimedAt })
    .where(
      and(
        eq(setlistTable.id, setlistId),
        or(
          isNull(setlistTable.spotifyPlaylistId),
          sql`${setlistTable.spotifyPlaylistAccountId} IS DISTINCT FROM ${accountId}`,
          deadPlaylistId === null ? undefined : eq(setlistTable.spotifyPlaylistId, deadPlaylistId),
        ),
        or(
          isNull(setlistTable.spotifyPlaylistClaimedAt),
          lt(setlistTable.spotifyPlaylistClaimedAt, staleBefore),
        ),
      ),
    )
    .returning({ id: setlistTable.id });
  return claimed.length > 0;
}

export async function hasClaimedPlaylistCreation(request: PlaylistClaimRequest): Promise<boolean> {
  return await hasClaimedPlaylistCreationWithin(getDatabase(), request);
}

function isHoldingClaim(claim: PlaylistClaim) {
  return and(
    eq(setlistTable.id, claim.setlistId),
    eq(setlistTable.spotifyPlaylistClaimedAt, claim.claimedAt),
  );
}

export async function settleCreatedPlaylist(
  claim: PlaylistClaim,
  playlist: { readonly id: string; readonly accountId: string },
): Promise<void> {
  await getDatabase()
    .update(setlistTable)
    .set({
      spotifyPlaylistId: playlist.id,
      spotifyPlaylistAccountId: playlist.accountId,
      spotifyPlaylistExportedAt: claim.claimedAt,
      spotifyPlaylistClaimedAt: null,
    })
    .where(isHoldingClaim(claim));
}

export async function settleUpdatedPlaylist(
  setlistId: string,
  playlistId: string,
  exportedAt: Date,
): Promise<void> {
  await getDatabase()
    .update(setlistTable)
    .set({ spotifyPlaylistExportedAt: exportedAt })
    .where(and(eq(setlistTable.id, setlistId), eq(setlistTable.spotifyPlaylistId, playlistId)));
}

export async function releasePlaylistClaim(claim: PlaylistClaim): Promise<void> {
  await getDatabase()
    .update(setlistTable)
    .set({ spotifyPlaylistClaimedAt: null })
    .where(isHoldingClaim(claim));
}
