/** @Feature songs */

import { selectSetlistDisplayName } from '../../lib/setlist-name.utils';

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
const LONGEST_NAMES_WRITTEN_ON_THE_PAGE = 60;

export function describeSetlistsOfSong(
  setlists: readonly SetlistOfSong[],
  songId: string,
  untitledName: string,
): SetlistsLine {
  const holding = selectSetlistsOfSong(setlists, songId).map((setlist) => ({
    ...setlist,
    name: selectSetlistDisplayName(setlist.name, untitledName),
  }));
  if (holding.length === 0) {
    return { kind: 'written', messageKey: 'catalog.inNoSetlist', names: '' };
  }
  const names = holding.map((setlist) => setlist.name).join(SETLIST_NAME_SEPARATOR);
  return holding.length > 1 && names.length > LONGEST_NAMES_WRITTEN_ON_THE_PAGE
    ? { kind: 'counted', setlists: holding }
    : { kind: 'written', messageKey: 'catalog.inSetlists', names };
}
