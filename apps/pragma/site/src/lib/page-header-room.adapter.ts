/** @Feature shell */

import { hasRoomForList } from './page-header-room.utils';

export const HEADER_HEIGHT_PROPERTY = '--page-header-height';
export const NOTICE_HEIGHT_PROPERTY = '--failure-notice-height';
export const TALL_HEADER_ATTRIBUTE = 'data-tall-header';

type RoomKeeper = (element: HTMLElement | null) => (() => void) | undefined;

const PAGE = 'html';
const TYPED_FIELD = ':is(input:not([type=checkbox], [type=radio], [type=range]), textarea):focus';
const SCENE_OR_PAGE = 'dialog, html';

function readHeight(property: string): number {
  return Number.parseFloat(document.documentElement.style.getPropertyValue(property)) || 0;
}

function markTallHeader(): void {
  if (document.querySelector(TYPED_FIELD) !== null) return;
  const page = document.documentElement;
  const hasRoom = hasRoomForList({
    headerHeight: readHeight(HEADER_HEIGHT_PROPERTY),
    noticeHeight: readHeight(NOTICE_HEIGHT_PROPERTY),
    screenHeight: page.clientHeight,
  });
  page.toggleAttribute(TALL_HEADER_ATTRIBUTE, !hasRoom);
}

function keepRoomIn(property: string, holderSelector: string): RoomKeeper {
  return (element) => {
    if (element === null) return undefined;
    const holder = element.closest<HTMLElement>(holderSelector);
    if (holder === null) return undefined;
    const { style } = holder;
    const writeHeight = (): void => {
      style.setProperty(property, `${element.getBoundingClientRect().height}px`);
      markTallHeader();
    };
    writeHeight();
    const canObserve = typeof window.ResizeObserver === 'function';
    const observer = canObserve ? new ResizeObserver(writeHeight) : null;
    observer?.observe(element, { box: 'border-box' });
    window.addEventListener('resize', writeHeight);
    document.addEventListener('focusout', writeHeight);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', writeHeight);
      document.removeEventListener('focusout', writeHeight);
      style.removeProperty(property);
      markTallHeader();
    };
  };
}

/** @DependsOnExternal browser-resize-observer */
// @FollowsBlueprint ref-callback-browser-api
export const reserveRoomForPageHeader = keepRoomIn(HEADER_HEIGHT_PROPERTY, PAGE);
export const reserveRoomForFailureNotice = keepRoomIn(NOTICE_HEIGHT_PROPERTY, PAGE);
export const reserveRoomForSceneNotice = keepRoomIn(NOTICE_HEIGHT_PROPERTY, SCENE_OR_PAGE);
