/** @Feature shell */

export const HEADER_HEIGHT_PROPERTY = '--page-header-height';
export const NOTICE_HEIGHT_PROPERTY = '--failure-notice-height';

type RoomKeeper = (element: HTMLElement | null) => (() => void) | undefined;

function keepRoomIn(property: string): RoomKeeper {
  return (element) => {
    if (element === null) return undefined;
    const rootStyle = element.ownerDocument.documentElement.style;
    const writeHeight = (): void => {
      rootStyle.setProperty(property, `${element.getBoundingClientRect().height}px`);
    };
    writeHeight();
    const canObserve = typeof window.ResizeObserver === 'function';
    const observer = canObserve ? new ResizeObserver(writeHeight) : null;
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      rootStyle.removeProperty(property);
    };
  };
}

/** @DependsOnExternal browser-resize-observer */
// @FollowsBlueprint ref-callback-browser-api
export const reserveRoomForPageHeader = keepRoomIn(HEADER_HEIGHT_PROPERTY);
export const reserveRoomForFailureNotice = keepRoomIn(NOTICE_HEIGHT_PROPERTY);
