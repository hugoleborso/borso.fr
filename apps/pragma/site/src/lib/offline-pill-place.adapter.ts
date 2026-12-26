/** @DependsOnExternal browser-resize-observer */
/** @Feature shell */

import {
  type Box,
  isDrawn,
  placePill,
  type PillExtent,
  type Surroundings,
} from './offline-pill-place.core';

export interface OfflinePillPlace {
  readonly element: HTMLElement;
  readonly follow: (anchor: HTMLElement | null) => (() => void) | undefined;
}

const PAGE_SELECTOR = 'main';
const HEADER_SELECTOR = '[data-page-header]';
const BACKDROP_SELECTOR = 'canvas';
const CONTROL_SELECTOR = 'a, button, input, select, textarea, [role=tab], :empty';
const PILL_CLASS = 'absolute z-20 pointer-events-none group/pill data-[on-page]:fixed';
const ON_PAGE_ATTRIBUTE = 'data-on-page';
const CONTENT_CHANGES = { childList: true, subtree: true, characterData: true } as const;

function isElementDrawn(element: Element): boolean {
  return isDrawn(element.getBoundingClientRect());
}

function isText({ nodeType }: Node): boolean {
  return nodeType === Node.TEXT_NODE;
}

function listLinesOf(text: Node): readonly DOMRect[] {
  const range = document.createRange();
  range.selectNodeContents(text);
  return [...range.getClientRects()].filter(isDrawn);
}

function findPlace(page: Element): Element {
  return [...page.querySelectorAll(HEADER_SELECTOR)].find(isElementDrawn) ?? page;
}

function readFrame(place: Element): Box {
  const { top, bottom, left, right } = place.getBoundingClientRect();
  return { top: Math.max(top, 0), bottom, left, right };
}

function readOrigin(place: Element): Pick<Box, 'top' | 'right'> {
  const isHeader = place.matches(HEADER_SELECTOR);
  const wholeWindow = { top: 0, right: document.documentElement.clientWidth };
  return isHeader ? place.getBoundingClientRect() : wholeWindow;
}

function readSurroundings(place: Element, pill: Element): Surroundings {
  const others = [...place.querySelectorAll(`:not(${BACKDROP_SELECTOR})`)]
    .filter((element) => !pill.contains(element))
    .filter(isElementDrawn);
  return {
    place: readFrame(place),
    padding: Number.parseFloat(getComputedStyle(place).paddingRight) || 0,
    lines: others.flatMap((element) => [...element.childNodes].filter(isText).flatMap(listLinesOf)),
    controls: others
      .filter((element) => element.matches(CONTROL_SELECTOR))
      .map((element) => element.getBoundingClientRect()),
  };
}

// @FollowsBlueprint ref-callback-browser-api
export function createOfflinePillPlace(): OfflinePillPlace {
  const element = document.createElement('div');
  element.className = PILL_CLASS;

  function measure(extent: PillExtent): DOMRect {
    element.dataset.extent = extent;
    return element.getBoundingClientRect();
  }

  function settleIn(place: Element): void {
    const origin = readOrigin(place);
    const { extent, top, right } = placePill(
      {
        whole: measure('whole'),
        short: measure('short'),
        state: measure('state'),
        dot: measure('dot'),
      },
      readSurroundings(place, element),
    );
    element.dataset.extent = extent;
    element.toggleAttribute(ON_PAGE_ATTRIBUTE, !place.matches(HEADER_SELECTOR));
    element.style.top = `${top - origin.top}px`;
    element.style.right = `${origin.right - right}px`;
  }

  return {
    element,
    follow: (anchor) => {
      const page = anchor?.closest(PAGE_SELECTOR);
      if (page === null || page === undefined) return undefined;
      const settle = (): void => {
        if (element.childElementCount === 0) return;
        const place = findPlace(page);
        const isElsewhere = element.parentElement !== place;
        if (isElsewhere) {
          resizes.disconnect();
          resizes.observe(place);
          place.append(element);
        }
        settleIn(place);
      };
      const resizes = new ResizeObserver(settle);
      const changes = new MutationObserver(settle);
      changes.observe(page, CONTENT_CHANGES);
      changes.observe(element, CONTENT_CHANGES);
      window.addEventListener('resize', settle);
      document.fonts.addEventListener('loadingdone', settle);
      settle();
      return () => {
        changes.disconnect();
        resizes.disconnect();
        window.removeEventListener('resize', settle);
        document.fonts.removeEventListener('loadingdone', settle);
        element.remove();
      };
    },
  };
}
