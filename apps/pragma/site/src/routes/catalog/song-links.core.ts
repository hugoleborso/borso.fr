/** @Feature songs */

import type { SongListenProvider } from '../../lib/listen-links.utils';

export interface ProviderLink {
  readonly provider: SongListenProvider;
}

export const SONG_LINK_PROVIDER_LABEL_KEY = {
  deezer: 'catalog.listenDeezer',
  spotify: 'catalog.listenSpotify',
  youtube: 'catalog.listenYoutube',
  other: 'catalog.listenOther',
} as const satisfies Readonly<Record<SongListenProvider, string>>;

const FIRST_OF_ITS_PROVIDER = 1;

// @FollowsBlueprint core-view-projection
export function nameSongLinks(
  links: readonly ProviderLink[],
  nameOfProvider: (provider: SongListenProvider) => string,
): string[] {
  return links.map(({ provider }, index) => {
    const rank = links.slice(0, index + 1).filter((link) => link.provider === provider).length;
    const name = nameOfProvider(provider);
    return rank === FIRST_OF_ITS_PROVIDER ? name : `${name} ${String(rank)}`;
  });
}

export function selectShownLinkIndex(pickedIndex: number, linkCount: number): number {
  return pickedIndex < linkCount ? pickedIndex : 0;
}
