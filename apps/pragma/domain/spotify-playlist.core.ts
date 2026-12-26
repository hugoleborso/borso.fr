export interface SetlistSpotifyPlaylist {
  readonly id: string;
  readonly accountId: string;
  readonly exportedAt: string;
}

export interface StoredSpotifyPlaylist {
  readonly id: string | null;
  readonly accountId: string | null;
  readonly exportedAt: Date | null;
}

// @FollowsBlueprint core-projection
export function resolveSetlistSpotifyPlaylist(
  stored: StoredSpotifyPlaylist,
): SetlistSpotifyPlaylist | null {
  const { id, accountId, exportedAt } = stored;
  if (id === null || accountId === null || exportedAt === null) return null;
  return { id, accountId, exportedAt: exportedAt.toISOString() };
}
