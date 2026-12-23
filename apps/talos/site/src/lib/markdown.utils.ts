import type { PageTitles } from '@domain/markdown-page.core';
import { splitFrontMatter } from '@domain/front-matter.core';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { buildPageNamer } from './plain-text.core';
import { convertWikilinksToMarkdown } from './wikilinks.core';

const MARKED_OPTIONS = { async: false, breaks: true } as const;

// @FollowsBlueprint utils-pure-module
export function renderMarkdownToSafeHtml(
  markdown: string,
  pageTitles: PageTitles | undefined,
): string {
  const html = marked.parse(
    convertWikilinksToMarkdown(splitFrontMatter(markdown).body, buildPageNamer(pageTitles)),
    MARKED_OPTIONS,
  );
  return DOMPurify.sanitize(html);
}

export function renderTitleToSafeHtml(title: string, pageTitles: PageTitles | undefined): string {
  return DOMPurify.sanitize(
    marked.parseInline(
      convertWikilinksToMarkdown(title, buildPageNamer(pageTitles)),
      MARKED_OPTIONS,
    ),
  );
}
