/** @Feature shell */

import { useState } from 'react';
import { followListUnderHeader } from './header-fold.adapter';
import { shouldFoldHeader } from './header-fold.core';

export interface HeaderFold {
  readonly isFolded: boolean;
  readonly unfold: () => void;
  readonly followList: ReturnType<typeof followListUnderHeader>;
}

// @FollowsBlueprint hook-stateless-callback
export function useHeaderFold(listSelector: string): HeaderFold {
  const [isFolded, setIsFolded] = useState(false);
  const [followList] = useState(() =>
    followListUnderHeader(listSelector, (reading) => {
      setIsFolded((wasFolded) => shouldFoldHeader(wasFolded, reading));
    }),
  );
  return { isFolded, unfold: () => setIsFolded(false), followList };
}
