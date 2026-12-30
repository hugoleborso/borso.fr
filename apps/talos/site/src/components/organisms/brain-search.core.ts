import type { PageTitles } from '@domain/markdown-page.core';
import { foldForSearch } from '@domain/search.core';
import type { QueryRead } from '@borso/shared/query-cache/query-read';
import { readTitleText } from '../../lib/plain-text.core';

export const SEARCH_DEBOUNCE_MS = 250;
const MINIMUM_QUERY_LENGTH = 2;
const ELLIPSIS = '…';
const LINE_BREAK = '\n';
const APART_SEPARATOR = ' · ';
const LINE_MARK_PATTERN = /^(…?)\s*(?:(#{1,6})|([-+*])|>)\s+/;
const LEADING_PUNCTUATION_PATTERN = /^…[\s.,;:!?)]+/;

// @FollowsBlueprint core-view-intent
export function normaliseSearchQuery(rawQuery: string): string {
  return rawQuery.trim();
}

export function isSearchableQuery(query: string): boolean {
  return normaliseSearchQuery(query).length >= MINIMUM_QUERY_LENGTH;
}

export interface BrainSearchRead<Hit> extends QueryRead<readonly Hit[]> {
  readonly isPending: boolean;
  readonly isError: boolean;
}

export interface BrainSearchView<Hit> {
  readonly isFailureShown: boolean;
  readonly isLoading: boolean;
  readonly hits: readonly Hit[] | null;
}

export function describeBrainSearch<Hit>(
  isSearchable: boolean,
  search: BrainSearchRead<Hit>,
): BrainSearchView<Hit> {
  if (!isSearchable) return { isFailureShown: false, isLoading: false, hits: null };
  return {
    isFailureShown: search.isError,
    isLoading: search.isPending,
    hits: search.data ?? null,
  };
}

interface ExcerptLine {
  readonly text: string;
  readonly isHeading: boolean;
  readonly isApart: boolean;
}

function readExcerptLine(line: string, pageTitles: PageTitles | undefined): ExcerptLine {
  const mark = LINE_MARK_PATTERN.exec(line);
  const isHeading = mark?.[2] !== undefined;
  return {
    text: readTitleText(line.replace(LINE_MARK_PATTERN, '$1'), pageTitles).trim(),
    isHeading,
    isApart: isHeading || mark?.[3] !== undefined,
  };
}

function joinExcerptLines(lines: readonly ExcerptLine[]): string {
  return lines
    .map((line, index) => {
      const previous = lines[index - 1];
      if (previous === undefined) return line.text;
      return `${line.isApart || previous.isHeading ? APART_SEPARATOR : ' '}${line.text}`;
    })
    .join('');
}

export function selectExcerptText(
  excerpt: string,
  title: string,
  pageTitles: PageTitles | undefined,
): string | null {
  const foldedTitle = foldForSearch(readTitleText(title, pageTitles));
  const isInTitle = ({ text }: ExcerptLine): boolean =>
    foldedTitle.includes(foldForSearch(text.replaceAll(ELLIPSIS, '').trim()));
  const lines = excerpt.split(LINE_BREAK).map((line) => readExcerptLine(line, pageTitles));
  const firstNewLine = lines.findIndex((line) => !isInTitle(line));
  if (firstNewLine === -1) return null;
  return joinExcerptLines(lines.slice(firstNewLine)).replace(LEADING_PUNCTUATION_PATTERN, ELLIPSIS);
}
