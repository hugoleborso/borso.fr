/** @Feature sessions */

import { useRef } from 'react';
import { type Location, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useNavigateTo } from '../../lib/navigation.hook';
import { absorbSecondTouch } from '../../lib/second-touch.adapter';
import {
  isOpenedByPicking,
  isOpenedFromThePage,
  isStageFullScreen,
  OPENED_BY_PICKING,
  OPENED_FROM_THE_PAGE,
  selectStageSearch,
} from './stage-full-screen.core';

const ONE_ENTRY_BACK = -1;

export interface StageFullScreen {
  readonly isFullScreen: boolean;
  readonly isPickVisit: boolean;
  readonly enter: () => void;
  readonly enterByPicking: () => void;
  readonly leave: () => void;
}

// @FollowsBlueprint hook-stateless-callback
export function useStageFullScreen(): StageFullScreen {
  const [search] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const navigateTo = useNavigateTo();
  const movedFrom = useRef<Location | null>(null);
  const isPageBehind = isOpenedFromThePage(location.state);
  const moveOnce = (move: () => void): void => {
    const isAlreadyMoving = movedFrom.current === location;
    if (isAlreadyMoving) return;
    movedFrom.current = location;
    move();
  };
  const enterWith = (state: object): void =>
    moveOnce(() => navigateTo({ search: selectStageSearch(search, true) }, { state }));
  const goBackToPage = (): void => {
    absorbSecondTouch(window);
    if (isPageBehind) {
      void navigate(ONE_ENTRY_BACK);
      return;
    }
    navigateTo({ search: selectStageSearch(search, false) }, { replace: true });
  };
  return {
    isFullScreen: isStageFullScreen(search),
    isPickVisit: isStageFullScreen(search) && isOpenedByPicking(location.state),
    enter: () => enterWith(OPENED_FROM_THE_PAGE),
    enterByPicking: () => enterWith(OPENED_BY_PICKING),
    leave: () => moveOnce(goBackToPage),
  };
}
