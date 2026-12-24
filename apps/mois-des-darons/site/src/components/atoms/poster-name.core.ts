const LINES_OF_A_POSTER_NAME = 2;
const SPACES = /\s+/u;

const LETTERS_OF_THE_SHORTEST = 6;
const LETTERS_OF_A_SHORT = 9;
const LETTERS_OF_A_MEDIUM = 13;
const LETTERS_OF_A_LONG = 18;

const LONGEST_BY_FIT = [
  ['shortest', LETTERS_OF_THE_SHORTEST],
  ['short', LETTERS_OF_A_SHORT],
  ['medium', LETTERS_OF_A_MEDIUM],
  ['long', LETTERS_OF_A_LONG],
] as const;

export type PosterNameFit = (typeof LONGEST_BY_FIT)[number][0] | 'longest';

// @FollowsBlueprint core-decision
export function selectPosterNameFit(name: string, lettersBeside = 0): PosterNameFit {
  const wordLengths = name.split(SPACES).map((word) => word.length);
  const widestLine =
    Math.max(...wordLengths, Math.ceil(name.length / LINES_OF_A_POSTER_NAME)) + lettersBeside;
  return LONGEST_BY_FIT.find(([, longest]) => widestLine <= longest)?.[0] ?? 'longest';
}
