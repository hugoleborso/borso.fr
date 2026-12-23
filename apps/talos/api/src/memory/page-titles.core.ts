import { splitFrontMatter } from '@domain/front-matter.core';
import { listWikilinkTargets, type PageTitles, readPageTitle } from '@domain/markdown-page.core';
import { readSlugTail } from './memory-text.core';

export interface PageHead {
  readonly slug: string;
  readonly title: string | null;
  readonly head: string;
}

export type StoredTitles = ReadonlyMap<string, string>;

function readStoredTitle(page: PageHead): string {
  const storedTitle = page.title?.trim() ?? '';
  return readPageTitle(
    splitFrontMatter(page.head).body,
    storedTitle === '' ? readSlugTail(page.slug) : storedTitle,
  );
}

// @FollowsBlueprint core-projection
export function projectStoredTitles(pages: readonly PageHead[]): StoredTitles {
  return new Map(pages.map((page) => [page.slug, readStoredTitle(page)]));
}

function listTextsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  return Object.values(value ?? {}).flatMap(listTextsIn);
}

export function listPathsInTexts(value: unknown): string[] {
  return [...new Set(listTextsIn(value).flatMap(listWikilinkTargets))];
}

export function listPathsInTitles(titles: StoredTitles): string[] {
  return [...new Set([...titles.values()].flatMap(listWikilinkTargets))];
}

function selectTitlesOf(titles: StoredTitles, paths: readonly string[]): StoredTitles {
  const wantedPaths = new Set(paths);
  return new Map([...titles].filter(([path]) => wantedPaths.has(path)));
}

export function selectPageTitles(titles: StoredTitles, paths: readonly string[]): PageTitles {
  const pathsInTitles = listPathsInTitles(selectTitlesOf(titles, paths));
  return Object.fromEntries(selectTitlesOf(titles, [...paths, ...pathsInTitles]));
}
