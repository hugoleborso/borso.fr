/** @Feature shell */

import { type UIEvent, useState } from 'react';
import { shouldFoldHeader } from './header-fold.core';

export interface HeaderFold {
  readonly isFolded: boolean;
  readonly unfold: () => void;
  readonly followScroll: (event: UIEvent<HTMLElement>) => void;
}

// @FollowsBlueprint hook-stateless-callback
export function useHeaderFold(listSelector: string): HeaderFold {
  const [isFolded, setIsFolded] = useState(false);
  return {
    isFolded,
    unfold: () => setIsFolded(false),
    followScroll: ({ target, currentTarget }) => {
      if (!(target instanceof HTMLElement) || !target.matches(listSelector)) return;
      const header = currentTarget.querySelector('[data-page-header]');
      setIsFolded(
        shouldFoldHeader({
          isFolded,
          scrolledPx: target.scrollTop,
          scrollRoomPx: target.scrollHeight - target.clientHeight,
          headerHeightPx: header?.getBoundingClientRect().height ?? 0,
        }),
      );
    },
  };
}
