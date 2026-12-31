import { hasRead } from '@borso/shared/query-cache/query-read';
import { notifyManager, type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useState, useSyncExternalStore } from 'react';
import { authKeys, type SignedInAccountAnswer } from '../../lib/queries/auth';
import {
  type FirstReadKey,
  type PageFacts,
  selectFirstReadFailure,
} from './first-read-failure.core';

export interface FirstReadFailure {
  readonly sentenceKey: FirstReadKey | null;
  readonly isReadingAgain: boolean;
  readonly readAgain: () => void;
}

function followFirstReads(queryClient: QueryClient, route: PageFacts['route']) {
  let shownKey: FirstReadKey | null = null;
  return {
    subscribe: (onStoreChange: () => void) =>
      queryClient.getQueryCache().subscribe(notifyManager.batchCalls(onStoreChange)),
    readSentenceKey: () => {
      const signedIn = queryClient.getQueryData<SignedInAccountAnswer>(authKeys.signedInAccount());
      shownKey = selectFirstReadFailure(
        shownKey,
        queryClient.getQueryCache().findAll({ type: 'active' }),
        { route, isSignedOut: signedIn?.account === null },
      );
      return shownKey;
    },
  };
}

// @FollowsBlueprint hook-external-store
export function useFirstReadFailure(route: PageFacts['route']): FirstReadFailure {
  const queryClient = useQueryClient();
  const [isReadingAgain, setIsReadingAgain] = useState(false);
  const [{ subscribe, readSentenceKey }] = useState(() => followFirstReads(queryClient, route));
  const sentenceKey = useSyncExternalStore(subscribe, readSentenceKey, readSentenceKey);

  async function readUnreadAgain(): Promise<void> {
    // eslint-disable-next-line borso/no-hand-kept-wait -- one button reads the whole page again, and no row sends it
    setIsReadingAgain(true);
    await queryClient.refetchQueries({ type: 'active', predicate: ({ state }) => !hasRead(state) });
    setIsReadingAgain(false);
  }

  return {
    sentenceKey,
    isReadingAgain,
    readAgain: () => {
      void readUnreadAgain();
    },
  };
}
