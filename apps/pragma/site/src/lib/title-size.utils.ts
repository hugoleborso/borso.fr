export type TitleSize = 'regular' | 'long' | 'longest';

const LONGEST_REGULAR_TITLE = 40;
const LONGEST_LONG_TITLE = 120;

// @FollowsBlueprint utils-pure-module
export function selectTitleSize(title: string): TitleSize {
  if (title.length > LONGEST_LONG_TITLE) return 'longest';
  return title.length > LONGEST_REGULAR_TITLE ? 'long' : 'regular';
}
