import { readOpeningIndexRequest as readFullIndexRequest } from '@/games/game-openings.setup';
import { buildOpeningIndex, type OpeningIndex } from '@/openings-lookup/opening-lookup.core';

const EMPTY_INDEX_REQUEST = Promise.resolve(buildOpeningIndex([]));

const REQUEST_BY_NEED = {
  true: readFullIndexRequest,
  false: () => EMPTY_INDEX_REQUEST,
} as const;

// @FollowsBlueprint route-suspense-resource
export function readOpeningIndexRequest(isNeeded: boolean): Promise<OpeningIndex> {
  return REQUEST_BY_NEED[`${isNeeded}`]();
}
