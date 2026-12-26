export type TitleSize = 'regular' | 'long' | 'longest';

const LONGEST_REGULAR_TITLE = 40;
const LONGEST_LONG_TITLE = 120;
const LONGEST_NAME_SHOWN_WHOLE = 48;

// @FollowsBlueprint utils-pure-module
export function selectTitleSize(title: string): TitleSize {
  if (title.length > LONGEST_LONG_TITLE) return 'longest';
  return title.length > LONGEST_REGULAR_TITLE ? 'long' : 'regular';
}

export function isExtremeName(name: string): boolean {
  return name.length > LONGEST_NAME_SHOWN_WHOLE;
}

export function hasExtremeName(factsLine: string): boolean {
  return factsLine.split(/\s·\s/).some(isExtremeName);
}
