export interface SearchRead<Hit> {
  readonly data: { readonly hits: readonly Hit[] } | undefined;
  readonly isFetching: boolean;
  readonly error: unknown;
}

export interface SearchAnswer<Hit> {
  readonly hits: readonly Hit[];
  readonly isNothingFound: boolean;
  readonly isShown: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeSearchAnswer<Hit>(search: SearchRead<Hit>): SearchAnswer<Hit> {
  const { data, isFetching, error } = search;
  return {
    hits: data?.hits ?? [],
    isNothingFound: data?.hits.length === 0 && !isFetching,
    isShown: isFetching || data !== undefined || error !== null,
  };
}
