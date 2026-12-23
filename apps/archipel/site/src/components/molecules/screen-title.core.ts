export type TitleFit = 'one-line' | 'two-lines' | 'three-lines';

const LONGEST_TITLE_BESIDE_AN_ASIDE = 13;
const LONGEST_TITLE_ON_TWO_LINES = 28;

// @FollowsBlueprint core-decision
export function selectTitleFit(length: number, hasAside: boolean): TitleFit {
  if (!hasAside || length <= LONGEST_TITLE_BESIDE_AN_ASIDE) return 'one-line';
  return length <= LONGEST_TITLE_ON_TWO_LINES ? 'two-lines' : 'three-lines';
}
