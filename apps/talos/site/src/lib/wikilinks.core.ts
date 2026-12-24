import { stripMarkdownExtension } from '@domain/markdown-page.core';
import type { TodoListName } from '@domain/todo-list.core';

export const BRAIN_ROUTE = '/brain';
export const COMMITMENT_LIST_ROUTE = '/commitments';
const PAGE_ROUTE_PREFIX = `${BRAIN_ROUTE}/page/`;
const COMMITMENT_ROUTE_PREFIX = `${COMMITMENT_LIST_ROUTE}/`;
export const TODO_LIST_ROUTES = {
  main: '/todos',
  work: '/work-todos',
} as const satisfies Record<TodoListName, string>;
export const TODO_LIST_PARAMETER = 'list';
const MARKDOWN_EXTENSION = '.md';
const WIKILINK_PATTERN = /\[\[([^\]|#]+)(#[^\]|]*)?(?:\|([^\]]+))?\]\]/g;
const MARKDOWN_MARK_PATTERN = /[\\`*_[\]<]/g;
const SCHEME_PATTERN = /^[a-z][a-z\d+.-]*:/i;
const LEADING_SLASHES_PATTERN = /^\/+/;
const ANCHOR_PATTERN = /#.*$/s;
const PATH_SEPARATOR = '/';
const SLUG_SEPARATOR = '-';
const DISPLAY_LANGUAGE = 'fr';

export function normalisePagePath(target: string): string {
  return stripMarkdownExtension(
    target.replace(ANCHOR_PATTERN, '').trim().replace(LEADING_SLASHES_PATTERN, ''),
  );
}

// @FollowsBlueprint core-view-projection
export function buildPageHref(pagePath: string): string {
  return `${PAGE_ROUTE_PREFIX}${encodeURI(normalisePagePath(pagePath))}`;
}

export function buildCommitmentHref(commitmentPath: string): string {
  return `${COMMITMENT_ROUTE_PREFIX}${encodeURI(normalisePagePath(commitmentPath))}`;
}

export function buildTodoHref(todoId: string, list: TodoListName): string {
  return `${TODO_LIST_ROUTES[list]}${PATH_SEPARATOR}${encodeURIComponent(todoId)}`;
}

export function buildTodoListHref(list: TodoListName): string {
  return `${TODO_LIST_ROUTES.main}?${TODO_LIST_PARAMETER}=${list}`;
}

export function selectPageLabel(pagePath: string): string {
  const normalised = normalisePagePath(pagePath);
  return normalised.slice(normalised.lastIndexOf(PATH_SEPARATOR) + 1);
}

export function selectPageName(pagePath: string): string {
  return selectPageLabel(pagePath)
    .split(SLUG_SEPARATOR)
    .filter((word) => word !== '')
    .map((word) => `${word.charAt(0).toLocaleUpperCase(DISPLAY_LANGUAGE)}${word.slice(1)}`)
    .join(' ');
}

export function replaceWikilinks(
  markdown: string,
  writeLink: (target: string, label: string | undefined) => string,
): string {
  return markdown.replaceAll(
    WIKILINK_PATTERN,
    (_match, target: string, _anchor: string | undefined, label: string | undefined) =>
      writeLink(target, label?.trim()),
  );
}

function escapeMarkdown(text: string): string {
  return text.replaceAll(MARKDOWN_MARK_PATTERN, String.raw`\$&`);
}

export function convertWikilinksToMarkdown(
  markdown: string,
  nameTarget: (target: string) => string,
): string {
  return replaceWikilinks(
    markdown,
    (target, label) => `[${label ?? escapeMarkdown(nameTarget(target))}](${buildPageHref(target)})`,
  );
}

export function selectInAppPath(href: string): string | null {
  if (href.startsWith(PAGE_ROUTE_PREFIX)) return href;
  const isRepositoryFile =
    !SCHEME_PATTERN.test(href) && !href.startsWith('#') && href.endsWith(MARKDOWN_EXTENSION);
  return isRepositoryFile ? buildPageHref(href) : null;
}
