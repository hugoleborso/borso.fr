import { buildOpeningIndex, type OpeningIndex } from '@/openings-lookup/opening-lookup.core';
import { readOpeningsRequest } from '@/openings/openingsResource';

const indexRequest: { pending: Promise<OpeningIndex> | undefined } = { pending: undefined };

async function loadOpeningIndex(): Promise<OpeningIndex> {
  const { openings } = await readOpeningsRequest();
  return buildOpeningIndex(openings);
}

// @FollowsBlueprint route-suspense-resource
export function readOpeningIndexRequest(): Promise<OpeningIndex> {
  indexRequest.pending ??= loadOpeningIndex();
  return indexRequest.pending;
}
