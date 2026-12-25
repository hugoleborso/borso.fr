/** @DependsOnExternal browser-page-visibility */

const VISIBLE = 'visible';
const VISIBILITY_CHANGE_EVENT = 'visibilitychange';

export type VisibilityHost = Pick<
  Document,
  'visibilityState' | 'addEventListener' | 'removeEventListener'
>;

// @FollowsBlueprint injected-browser-api
export function whenPageIsVisible(
  onVisible: () => void,
  host: VisibilityHost = document,
): () => void {
  const check = (): void => {
    if (host.visibilityState !== VISIBLE) return;
    host.removeEventListener(VISIBILITY_CHANGE_EVENT, check);
    onVisible();
  };
  host.addEventListener(VISIBILITY_CHANGE_EVENT, check);
  check();
  return () => host.removeEventListener(VISIBILITY_CHANGE_EVENT, check);
}

export function watchShown(
  onShown: () => void,
): (element: HTMLElement | null) => (() => void) | undefined {
  return (element) => (element === null ? undefined : whenPageIsVisible(onShown));
}
