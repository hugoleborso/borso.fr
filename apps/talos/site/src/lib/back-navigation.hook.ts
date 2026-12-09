import { useNavigate } from 'react-router-dom';
import { applyBackStep, selectBackStep } from './back-navigation.core';

const PREVIOUS_ENTRY = -1;

/**
 * @Blueprint hook-stateless-callback
 * @BlueprintName Stateless Hook Returning Callbacks
 * @BlueprintUsage Use for a hook that holds no state of its own and hands a component callbacks over the router, a mutation or another hook.
 * @BlueprintDescription Calls `useNavigate` during render and returns a plain callback built on it, with no `useState`, ref or effect, so React owns nothing here beyond the hooks it reads. The decision of where back leads is made by the pure `selectBackStep` in `back-navigation.core.ts`, and `applyBackStep` only dispatches it, so every rule is tested without React and the hook stays a thin bridge from the rule to the router.
 */
export function useBackNavigation(fallbackHref: string): () => void {
  const navigate = useNavigate();
  return () => {
    applyBackStep(selectBackStep(window.history.state, fallbackHref), {
      goBack: () => void navigate(PREVIOUS_ENTRY),
      replace: (href) => void navigate(href, { replace: true }),
    });
  };
}
