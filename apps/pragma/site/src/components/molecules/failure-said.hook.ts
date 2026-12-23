import { type RefCallback, useCallback } from 'react';
import { noteFailureSaid } from '../../lib/failure-notice.store';

// @FollowsBlueprint ref-callback-browser-api
export function useFailureSaid(error: unknown): RefCallback<HTMLElement> {
  return useCallback(
    (sentence) => {
      if (sentence !== null) noteFailureSaid(error);
    },
    [error],
  );
}
