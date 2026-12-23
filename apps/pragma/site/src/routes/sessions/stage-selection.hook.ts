/** @Feature sessions */

import { useState } from 'react';
import {
  BREAKPOINT_BELOW_LG,
  useIsMediaQueryMatching,
} from '../../components/molecules/media-query-matching.hook';
import { scrollPageToTop } from '../../lib/page-scroll.adapter';
import { selectPickMove } from './stage-full-screen.core';
import type { StageFullScreen } from './stage-full-screen.hook';

export interface StageSelection {
  readonly selectedKey: string | null;
  readonly isCardOnlyFullScreen: boolean;
  readonly pick: (key: string) => void;
  readonly closeCard: () => void;
  readonly forget: () => void;
}

// @FollowsBlueprint hook-stateless-callback
export function useStageSelection(fullScreen: StageFullScreen): StageSelection {
  const { isPickVisit, isFullScreen } = fullScreen;
  const isCardOnlyFullScreen = useIsMediaQueryMatching(BREAKPOINT_BELOW_LG);
  const [chosenKey, setChosenKey] = useState<string | null>(null);
  const [visitedKey, setVisitedKey] = useState<string | null>(null);
  const choose = (key: string | null): void => {
    setChosenKey(key);
    scrollPageToTop();
  };
  return {
    selectedKey: isPickVisit ? visitedKey : chosenKey,
    isCardOnlyFullScreen,
    pick: (key) => {
      const move = selectPickMove({ isPickVisit, isFullScreen, isCardOnlyFullScreen });
      const isChosen = move === 'choose';
      const isEntering = move === 'enter';
      if (isChosen) choose(key);
      else setVisitedKey(key);
      if (isEntering) fullScreen.enterByPicking();
    },
    closeCard: () => {
      if (isPickVisit) fullScreen.leave();
      else choose(null);
    },
    forget: () => setChosenKey(null),
  };
}
