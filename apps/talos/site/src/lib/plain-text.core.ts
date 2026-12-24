import type { PageTitles } from '@domain/markdown-page.core';
import { normalisePagePath, replaceWikilinks, selectPageName } from './wikilinks.core';

const MARKDOWN_LINK_PATTERN = /\[([^\]]*)\]\([^)]*\)/g;
const INLINE_MARK_PATTERN = /(?<![\d*`])[*`]+|[*`]+(?![\d*`])/g;

// @FollowsBlueprint core-view-projection
export function dropLinksAndMarks(markdown: string): string {
  return markdown.replaceAll(MARKDOWN_LINK_PATTERN, '$1').replaceAll(INLINE_MARK_PATTERN, '');
}

type PageNamer = (path: string) => string;

function writeNames(text: string, nameTarget: PageNamer): string {
  return replaceWikilinks(text, (target, label) => label ?? nameTarget(target));
}

export function buildPageNamer(
  pageTitles: PageTitles | undefined,
  rebuildName: PageNamer = selectPageName,
): PageNamer {
  const nameWith =
    (nameTarget: PageNamer): PageNamer =>
    (path) => {
      const title = pageTitles?.[normalisePagePath(path)];
      return title === undefined
        ? rebuildName(path)
        : dropLinksAndMarks(writeNames(title, nameTarget));
    };
  return nameWith(nameWith(selectPageName));
}

export function nameLinkedPages(text: string, pageTitles: PageTitles | undefined): string {
  return writeNames(text, buildPageNamer(pageTitles));
}

export function readTitleText(title: string, pageTitles: PageTitles | undefined): string {
  return dropLinksAndMarks(nameLinkedPages(title, pageTitles));
}
