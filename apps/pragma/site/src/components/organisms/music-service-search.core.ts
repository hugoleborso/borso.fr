/** @Feature songs */

export function selectServiceQuery(
  isSearching: boolean,
  isOnline: boolean,
  searchedTitle: string,
): string {
  return isSearching && isOnline ? searchedTitle : '';
}

export interface ServiceSearchFacts<Hit> {
  readonly isSearching: boolean;
  readonly isOnline: boolean;
  readonly hits: readonly Hit[] | undefined;
}

export interface ServiceSearchView<Hit> {
  readonly hits: readonly Hit[];
  readonly hasHits: boolean;
  readonly isCutOff: boolean;
  readonly isListed: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeServiceSearch<Hit>(facts: ServiceSearchFacts<Hit>): ServiceSearchView<Hit> {
  const hits = facts.isSearching && facts.hits !== undefined ? facts.hits : [];
  const hasHits = hits.length > 0;
  const isCutOff = facts.isSearching && !facts.isOnline;
  return { hits, hasHits, isCutOff, isListed: isCutOff || hasHits };
}
