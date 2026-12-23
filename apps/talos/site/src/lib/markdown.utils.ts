import { splitFrontMatter } from '@domain/front-matter.core';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { convertWikilinksToMarkdown } from './wikilinks.core';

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
  return DOMPurify.sanitize(marked.parseInline(convertWikilinksToMarkdown(title), MARKED_OPTIONS));
}

export function readTitleText(title: string): string {
  return new DOMParser().parseFromString(renderTitleToSafeHtml(title), 'text/html').body
    .textContent;
}
