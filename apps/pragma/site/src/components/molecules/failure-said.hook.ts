import { type RefCallback, useCallback } from 'react';
import { claimFailures } from '../../lib/failure-notice.store';

// @FollowsBlueprint ref-callback-browser-api
export function useFailureSaid(error: unknown): RefCallback<HTMLElement> {
  return useCallback(
    (sentence) => (sentence === null ? undefined : claimFailures(sentence, error)),
    [error],
  );
}
