import type { ParseKeys } from 'i18next';
import { NetworkDropError } from './read-batch.core';

export function isCutByNetwork(error: unknown): boolean {
  return error instanceof NetworkDropError;
}

export function isErrorOfTheCut(error: unknown, isOnline: boolean): boolean {
  return !isOnline || isCutByNetwork(error);
}

export interface AnswerCounts {
  readonly atDeparture: number;
  readonly now: number;
}

export function isCutWithNoAnswerSince(
  error: unknown,
  { atDeparture, now }: AnswerCounts,
): boolean {
  return isCutByNetwork(error) && atDeparture === now;
}

// @FollowsBlueprint core-error-to-key
export function selectUnkeptFailureKey<Key extends ParseKeys>(
  error: unknown,
  refusalKey: Key,
): Key | 'common.needsNetwork' {
  return isCutByNetwork(error) ? 'common.needsNetwork' : refusalKey;
}
