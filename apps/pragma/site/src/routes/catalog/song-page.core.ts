/** @Feature songs */

export interface SetlistOfSong {
  readonly id: string;
  readonly name: string;
  readonly songIds: readonly string[];
}

// @FollowsBlueprint core-view-projection
export function selectSetlistsOfSong<Setlist extends SetlistOfSong>(
  setlists: readonly Setlist[],
  songId: string,
): Setlist[] {
  return setlists.filter((setlist) => setlist.songIds.includes(songId));
}

export type SetlistsLine =
  | {
      readonly kind: 'written';
      readonly messageKey: 'catalog.inNoSetlist' | 'catalog.inSetlists';
      readonly names: string;
    }
  | { readonly kind: 'counted'; readonly setlists: readonly SetlistOfSong[] };

const SETLIST_NAME_SEPARATOR = ', ';
const MAX_SETLISTS_WRITTEN_ON_THE_PAGE = 3;

export function describeSetlistsOfSong(
  setlists: readonly SetlistOfSong[],
  songId: string,
): SetlistsLine {
  const holding = selectSetlistsOfSong(setlists, songId);
  if (holding.length > MAX_SETLISTS_WRITTEN_ON_THE_PAGE) {
    return { kind: 'counted', setlists: holding };
  }
  if (holding.length === 0) {
    return { kind: 'written', messageKey: 'catalog.inNoSetlist', names: '' };
  }
  return {
    kind: 'written',
    messageKey: 'catalog.inSetlists',
    names: holding.map((setlist) => setlist.name).join(SETLIST_NAME_SEPARATOR),
  };
}
