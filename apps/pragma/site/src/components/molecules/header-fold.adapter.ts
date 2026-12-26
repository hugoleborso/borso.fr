/** @Feature shell */

import { computeHeightGivenByFold, type HeaderScrollReading } from './header-fold.core';

const HEADER = '[data-page-header]';
const TITLE_LINE = '[data-page-header-actions]';
const TABS = '[role=tablist]';

function readRect(element: Element | null | undefined): DOMRect {
  return element?.getBoundingClientRect() ?? new DOMRect();
}

function readScroll(scroller: Element, header: Element): HeaderScrollReading {
  return {
    scrolledPx: scroller.scrollTop,
    scrollRoomPx: scroller.scrollHeight - scroller.clientHeight,
    foldGivesPx: computeHeightGivenByFold({
      headerContentTop: readRect(header.firstElementChild).top,
      tabsTop: readRect(header.querySelector(TABS)).top,
      titleLineHeight: readRect(header.querySelector(TITLE_LINE)).height,
    }),
  };
}

function selectScroller(target: EventTarget | null, listSelector: string): Element | null {
  if (target === document) return document.documentElement;
  return target instanceof Element && target.matches(listSelector) ? target : null;
}

/** @DependsOnExternal browser-scroll */
// @FollowsBlueprint ref-callback-browser-api
export function followListUnderHeader(
  listSelector: string,
  onScroll: (reading: HeaderScrollReading) => void,
): (page: HTMLElement | null) => (() => void) | undefined {
  return (page) => {
    if (page === null) return undefined;
    const readAnyScroll = ({ target }: Event): void => {
      const scroller = selectScroller(target, listSelector);
      const header = page.querySelector(HEADER);
      if (scroller === null || header === null) return;
      const isLeavingWithThePage = getComputedStyle(header).position === 'absolute';
      const reading = readScroll(scroller, header);
      onScroll(isLeavingWithThePage ? { ...reading, scrolledPx: 0 } : reading);
    };
    document.addEventListener('scroll', readAnyScroll, true);
    return () => document.removeEventListener('scroll', readAnyScroll, true);
  };
}
