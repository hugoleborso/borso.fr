import type { ParseKeys } from 'i18next';

const SUMMARY_DAY_KEY = 'resume_le';

export interface RankedPage {
  readonly slug: string;
  readonly lateness: number;
}

// @FollowsBlueprint core-view-projection
export function orderLatePages<Page extends RankedPage>(pages: readonly Page[]): Page[] {
  return [...pages].sort((left, right) => right.lateness - left.lateness);
}

export function isPageLate(
  latePages: readonly { readonly slug: string }[] | undefined,
  path: string,
): boolean {
  return latePages?.some((page) => page.slug === path) ?? false;
}

export function selectSummaryLineKey(
  summarizedOn: string,
  isLate: boolean,
  chips: readonly (readonly [string, string])[],
): ParseKeys | null {
  const isDayOnChip = chips.some(
    ([key, value]) => key === SUMMARY_DAY_KEY && value === summarizedOn,
  );
  if (isDayOnChip) return isLate ? 'brain.page.late' : null;
  return isLate ? 'brain.page.summarized-late' : 'brain.page.summarized';
}
