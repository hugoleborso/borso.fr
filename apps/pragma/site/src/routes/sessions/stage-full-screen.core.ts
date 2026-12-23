/** @Feature sessions */

const FULL_SCREEN_PARAMETER = 'stage';
const FULL_SCREEN_VALUE = 'full';

export const OPENED_FROM_THE_PAGE = { isOpenedFromThePage: true } as const;

export function isStageFullScreen(search: URLSearchParams): boolean {
  return search.get(FULL_SCREEN_PARAMETER) === FULL_SCREEN_VALUE;
}

// @FollowsBlueprint core-decision
export function selectStageSearch(search: URLSearchParams, isFullScreen: boolean): string {
  const next = new URLSearchParams(search);
  next.delete(FULL_SCREEN_PARAMETER);
  if (isFullScreen) next.set(FULL_SCREEN_PARAMETER, FULL_SCREEN_VALUE);
  return next.toString();
}

// @FollowsBlueprint core-decision
export function isOpenedFromThePage(entryState: unknown): boolean {
  return (
    typeof entryState === 'object' && entryState !== null && 'isOpenedFromThePage' in entryState
  );
}

export function isFullScreenToggleShown(isStageFailed: boolean, isFullScreen: boolean): boolean {
  return isFullScreen || !isStageFailed;
}
