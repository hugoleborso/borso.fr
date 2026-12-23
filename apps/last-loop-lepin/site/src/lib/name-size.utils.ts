export type NameSize = 'regular' | 'long';

const LONGEST_REGULAR_NAME = 40;

// @FollowsBlueprint utils-pure-module
export function selectNameSize(name: string): NameSize {
  return name.length <= LONGEST_REGULAR_NAME ? 'regular' : 'long';
}
