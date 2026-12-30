export interface QueryRead<Data> {
  readonly data: Data | undefined;
}

// @FollowsBlueprint utils-pure-module
export function hasRead(query: QueryRead<unknown>): boolean {
  return query.data !== undefined;
}
