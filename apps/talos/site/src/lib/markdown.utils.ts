import { splitFrontMatter } from '@domain/front-matter.core';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { convertWikilinksToMarkdown, selectPageName } from './wikilinks.core';

const MARKED_OPTIONS = { async: false, breaks: true } as const;

// @FollowsBlueprint utils-pure-module
export function renderMarkdownToSafeHtml(markdown: string): string {
  const html = marked.parse(
    convertWikilinksToMarkdown(splitFrontMatter(markdown).body),
    MARKED_OPTIONS,
  );
  return DOMPurify.sanitize(html);
}

export function renderTitleToSafeHtml(title: string): string {
  return DOMPurify.sanitize(
    marked.parseInline(convertWikilinksToMarkdown(title, selectPageName), MARKED_OPTIONS),
  );
}
