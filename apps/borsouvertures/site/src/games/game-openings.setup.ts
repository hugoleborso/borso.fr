import { reportTaggedError } from '@/observability/error-reporting.adapter';
import { buildOpeningIndex, type OpeningIndex } from '@/openings-lookup/opening-lookup.core';
import { readOpeningsRequest } from '@/openings/openingsResource';
import type { NamedOpening } from '@/openings/types';
import { buildGameBook, type GameBook } from './game-book.core';

const requests: {
  openings: Promise<readonly NamedOpening[]> | undefined;
  index: Promise<OpeningIndex> | undefined;
  book: Promise<GameBook> | undefined;
} = { openings: undefined, index: undefined, book: undefined };

async function loadUntrainedOpenings(): Promise<readonly NamedOpening[]> {
  try {
    const { default: untrainedOpenings } = await import('@/openings/untrained-openings.json');
    return untrainedOpenings;
  } catch (error) {
    reportTaggedError(error, { source: 'untrained-openings' });
    return [];
  }
}

async function loadEveryOpening(): Promise<readonly NamedOpening[]> {
  const [{ openings }, untrainedOpenings] = await Promise.all([
    readOpeningsRequest(),
    loadUntrainedOpenings(),
  ]);
  return [...openings, ...untrainedOpenings];
}

function readEveryOpeningRequest(): Promise<readonly NamedOpening[]> {
  requests.openings ??= loadEveryOpening();
  return requests.openings;
}

// @FollowsBlueprint route-suspense-resource
export function readOpeningIndexRequest(): Promise<OpeningIndex> {
  requests.index ??= readEveryOpeningRequest().then(buildOpeningIndex);
  return requests.index;
}

export function readGameBookRequest(): Promise<GameBook> {
  requests.book ??= readEveryOpeningRequest().then(buildGameBook);
  return requests.book;
}
