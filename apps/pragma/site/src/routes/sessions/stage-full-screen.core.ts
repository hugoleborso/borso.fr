/** @Feature sessions */

const FULL_SCREEN_PARAMETER = 'stage';
const FULL_SCREEN_VALUE = 'full';

export const OPENED_FROM_THE_PAGE = { isOpenedFromThePage: true } as const;
export const OPENED_BY_PICKING = { ...OPENED_FROM_THE_PAGE, isOpenedByPicking: true } as const;

function isMarked(entryState: unknown, mark: string): boolean {
  return typeof entryState === 'object' && entryState !== null && mark in entryState;
}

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
  return isMarked(entryState, 'isOpenedFromThePage');
}

// @FollowsBlueprint core-decision
export function isPickVisit(search: URLSearchParams, entryState: unknown): boolean {
  return isStageFullScreen(search) && isMarked(entryState, 'isOpenedByPicking');
}

export function isSheetOverStage(isStaged: boolean, isFullScreen: boolean): boolean {
  return isStaged && isFullScreen;
}

export interface PickPlace {
  readonly isPickVisit: boolean;
  readonly isFullScreen: boolean;
  readonly isCardOnlyFullScreen: boolean;
}

export type PickMove = 'enter' | 'visit' | 'choose';

// @FollowsBlueprint core-decision
export function selectPickMove(place: PickPlace): PickMove {
  if (place.isPickVisit) return 'visit';
  return place.isCardOnlyFullScreen && !place.isFullScreen ? 'enter' : 'choose';
}

export function isFullScreenToggleShown(isStageFailed: boolean, isFullScreen: boolean): boolean {
  return isFullScreen || !isStageFailed;
}
