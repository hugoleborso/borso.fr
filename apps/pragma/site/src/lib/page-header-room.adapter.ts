/** @Feature shell */

export const HEADER_HEIGHT_PROPERTY = '--page-header-height';
export const NOTICE_HEIGHT_PROPERTY = '--failure-notice-height';

type RoomKeeper = (element: HTMLElement | null) => (() => void) | undefined;

const PAGE = 'html';
const SCENE_OR_PAGE = 'dialog, html';

function keepRoomIn(property: string, holderSelector: string): RoomKeeper {
  return (element) => {
    if (element === null) return undefined;
    const holder = element.closest<HTMLElement>(holderSelector);
    if (holder === null) return undefined;
    const { style } = holder;
    const writeHeight = (): void => {
      style.setProperty(property, `${element.getBoundingClientRect().height}px`);
    };
    writeHeight();
    const canObserve = typeof window.ResizeObserver === 'function';
    const observer = canObserve ? new ResizeObserver(writeHeight) : null;
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      style.removeProperty(property);
    };
  };
}

/** @DependsOnExternal browser-resize-observer */
// @FollowsBlueprint ref-callback-browser-api
export const reserveRoomForPageHeader = keepRoomIn(HEADER_HEIGHT_PROPERTY, PAGE);
export const reserveRoomForFailureNotice = keepRoomIn(NOTICE_HEIGHT_PROPERTY, PAGE);
export const reserveRoomForSceneNotice = keepRoomIn(NOTICE_HEIGHT_PROPERTY, SCENE_OR_PAGE);
