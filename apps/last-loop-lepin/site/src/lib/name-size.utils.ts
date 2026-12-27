export type NameSize = 'regular' | 'long';

const LONGEST_REGULAR_NAME = 40;

// @FollowsBlueprint utils-pure-module
export function selectNameSize(name: string): NameSize {
  return name.length <= LONGEST_REGULAR_NAME ? 'regular' : 'long';
}

const graphemes = new Intl.Segmenter();

// @FollowsBlueprint utils-pure-module
export function shortenName(name: string): string {
  const characters = Array.from(graphemes.segment(name), ({ segment }) => segment);
  if (characters.length <= LONGEST_REGULAR_NAME) return name;
  return `${characters.slice(0, LONGEST_REGULAR_NAME).join('').trimEnd()}…`;
}
