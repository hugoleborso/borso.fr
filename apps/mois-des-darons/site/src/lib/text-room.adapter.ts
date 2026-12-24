/** @DependsOnExternal browser-resize-observer */

// @FollowsBlueprint ref-callback-browser-api
export function fitAtEachResize(
  fit: () => void,
  watched: readonly HTMLElement[],
): (() => void) | undefined {
  fit();
  const canObserve = typeof window.ResizeObserver === 'function';
  if (!canObserve) return undefined;
  const observer = new ResizeObserver(fit);
  for (const element of watched) observer.observe(element);
  document.fonts.addEventListener('loadingdone', fit);
  return () => {
    observer.disconnect();
    document.fonts.removeEventListener('loadingdone', fit);
  };
}
