import { useNavigate } from 'react-router-dom';
import { applyBackStep, selectBackStep } from './back-navigation.core';

const PREVIOUS_ENTRY = -1;

// @FollowsBlueprint hook-stateful-helper
export function useBackNavigation(fallbackHref: string): () => void {
  const navigate = useNavigate();
  return () => {
    applyBackStep(selectBackStep(window.history.state, fallbackHref), {
      goBack: () => void navigate(PREVIOUS_ENTRY),
      replace: (href) => void navigate(href, { replace: true }),
    });
  };
}
