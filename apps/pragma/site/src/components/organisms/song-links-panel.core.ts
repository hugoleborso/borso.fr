/** @Feature songs */

import { selectShownLinkIndex } from '../../routes/catalog/song-links.core';

const FEWEST_LINKS_TO_CHOOSE_FROM = 2;

export interface SongLinksPanelView<Link> {
  readonly shownIndex: number;
  readonly shownLink: Link | undefined;
  readonly isChoiceShown: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeSongLinksPanel<Link>(
  links: readonly Link[],
  pickedIndex: number,
): SongLinksPanelView<Link> {
  const shownIndex = selectShownLinkIndex(pickedIndex, links.length);
  return {
    shownIndex,
    shownLink: links[shownIndex],
    isChoiceShown: links.length >= FEWEST_LINKS_TO_CHOOSE_FROM,
  };
}
