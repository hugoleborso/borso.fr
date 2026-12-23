import { convertWikilinksToMarkdown, selectPageName } from './wikilinks.core';

const MARKDOWN_LINK_PATTERN = /\[([^\]]*)\]\([^)]*\)/g;
const INLINE_MARK_PATTERN = /[*`]+/g;

// @FollowsBlueprint core-view-projection
export function dropLinksAndMarks(markdown: string): string {
  return markdown.replaceAll(MARKDOWN_LINK_PATTERN, '$1').replaceAll(INLINE_MARK_PATTERN, '');
}

export function readTitleText(title: string): string {
  return dropLinksAndMarks(convertWikilinksToMarkdown(title, selectPageName));
}
