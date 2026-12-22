import { reportTaggedError } from '@/observability/error-reporting.adapter';
import { buildOpeningIndex, type OpeningIndex } from '@/openings-lookup/opening-lookup.core';
import { readOpeningsRequest } from '@/openings/openingsResource';
import type { NamedOpening } from '@/openings/types';

const indexRequest: { pending: Promise<OpeningIndex> | undefined } = { pending: undefined };

async function loadUntrainedOpenings(): Promise<readonly NamedOpening[]> {
  try {
    const { default: untrainedOpenings } = await import('@/openings/untrained-openings.json');
    return untrainedOpenings;
  } catch (error) {
    reportTaggedError(error, { source: 'untrained-openings' });
    return [];
  }
}

async function loadOpeningIndex(): Promise<OpeningIndex> {
  const [{ openings }, untrainedOpenings] = await Promise.all([
    readOpeningsRequest(),
    loadUntrainedOpenings(),
  ]);
  return buildOpeningIndex([...openings, ...untrainedOpenings]);
}

// @FollowsBlueprint route-suspense-resource
export function readOpeningIndexRequest(): Promise<OpeningIndex> {
  indexRequest.pending ??= loadOpeningIndex();
  return indexRequest.pending;
}
