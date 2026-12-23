/** @Feature sessions */

import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useNavigateTo } from '../../lib/navigation.hook';
import {
  isOpenedFromThePage,
  isStageFullScreen,
  OPENED_FROM_THE_PAGE,
  selectStageSearch,
} from './stage-full-screen.core';

const ONE_ENTRY_BACK = -1;

export interface StageFullScreen {
  readonly isFullScreen: boolean;
  readonly enter: () => void;
  readonly leave: () => void;
}

// @FollowsBlueprint hook-stateless-callback
export function useStageFullScreen(): StageFullScreen {
  const [search] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const navigateTo = useNavigateTo();
  const isPageBehind = isOpenedFromThePage(location.state);
  return {
    isFullScreen: isStageFullScreen(search),
    enter: () =>
      navigateTo({ search: selectStageSearch(search, true) }, { state: OPENED_FROM_THE_PAGE }),
    leave: () => {
      if (isPageBehind) {
        void navigate(ONE_ENTRY_BACK);
        return;
      }
      navigateTo({ search: selectStageSearch(search, false) }, { replace: true });
    },
  };
}
