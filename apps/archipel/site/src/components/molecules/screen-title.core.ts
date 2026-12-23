const LONGEST_TITLE_BESIDE_AN_ASIDE = 18;
const LONGEST_TITLE_ON_TWO_LINES = 28;

// @FollowsBlueprint core-decision
export function selectTitleClass(length: number, hasAside: boolean): string {
  if (!hasAside || length <= LONGEST_TITLE_BESIDE_AN_ASIDE) return 'text-title truncate leading-8';
  if (length <= LONGEST_TITLE_ON_TWO_LINES) return 'line-clamp-2 text-base leading-6 wrap-anywhere';
  return 'line-clamp-3 text-sm leading-4 wrap-anywhere';
}
