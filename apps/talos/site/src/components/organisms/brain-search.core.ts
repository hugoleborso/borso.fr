import { foldForSearch } from '@domain/search.core';
import { readTitleText } from '../../lib/plain-text.core';

export const SEARCH_DEBOUNCE_MS = 250;
const MINIMUM_QUERY_LENGTH = 2;
const ELLIPSIS = '…';
const LINK_CUT_AT_THE_START_PATTERN = /^…([^[\]]+)\]\]/;
const LINK_CUT_AT_THE_END_PATTERN = /\[\[[^\]]*\]?…$/;
const HEADING_MARK_PATTERN = /(^|[\s…])#{1,6}\s+/g;
const LEADING_MARK_PATTERN = /^(…?)\s*[-+*>]\s+/;
const BULLET_PATTERN = /\s[-+*]\s+/g;
const LEADING_PUNCTUATION_PATTERN = /^…[\s.,;:!?)]+/;

// @FollowsBlueprint core-view-intent
export function normaliseSearchQuery(rawQuery: string): string {
  return rawQuery.trim();
}

export function isSearchableQuery(query: string): boolean {
  return normaliseSearchQuery(query).length >= MINIMUM_QUERY_LENGTH;
}

export function selectExcerptText(excerpt: string, title: string): string | null {
  const text = readTitleText(
    excerpt
      .replace(LINK_CUT_AT_THE_START_PATTERN, `${ELLIPSIS}[[$1]]`)
      .replace(LINK_CUT_AT_THE_END_PATTERN, ELLIPSIS)
      .replaceAll(HEADING_MARK_PATTERN, '$1')
      .replace(LEADING_MARK_PATTERN, '$1')
      .replaceAll(BULLET_PATTERN, ' · '),
  )
    .replace(LEADING_PUNCTUATION_PATTERN, ELLIPSIS)
    .trim();
  const isInTitle = foldForSearch(readTitleText(title)).includes(foldForSearch(text));
  return isInTitle ? null : text;
}
