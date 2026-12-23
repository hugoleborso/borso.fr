import type { ParseKeys } from 'i18next';
import { NetworkDropError } from './read-batch.core';

export function isCutByNetwork(error: unknown): boolean {
  return error instanceof NetworkDropError;
}

// @FollowsBlueprint core-error-to-key
export function selectUnkeptFailureKey<Key extends ParseKeys>(
  error: unknown,
  refusalKey: Key,
): Key | 'common.needsNetwork' {
  return isCutByNetwork(error) ? 'common.needsNetwork' : refusalKey;
}
