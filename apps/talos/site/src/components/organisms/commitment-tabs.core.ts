import { blankTitleLine } from './brain-page-title.core';
import { mergeSources, readSourceList } from './source-reference.core';

export interface CommitmentPage {
  readonly markdown: string;
  readonly frontMatter: { readonly sources?: string };
}

export interface CommitmentTabsView {
  readonly isTextShown: boolean;
  readonly sources: readonly string[];
}

// @FollowsBlueprint core-view-projection
export function describeCommitmentTabs(
  page: CommitmentPage | undefined,
  ownSource: string | undefined,
  isTitleAbove: boolean,
): CommitmentTabsView {
  const isTitleAlone = page !== undefined && blankTitleLine(page.markdown).trim() === '';
  return {
    isTextShown: !isTitleAbove || !isTitleAlone,
    sources: mergeSources(ownSource, readSourceList(page?.frontMatter.sources)),
  };
}
