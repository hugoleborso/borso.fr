export type TitleSize = 'regular' | 'long';

const LONGEST_REGULAR_TITLE = 40;

// @FollowsBlueprint utils-pure-module
export function selectTitleSize(title: string): TitleSize {
  return title.length > LONGEST_REGULAR_TITLE ? 'long' : 'regular';
}
