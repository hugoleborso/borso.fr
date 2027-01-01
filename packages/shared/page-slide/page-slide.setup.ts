/** @DependsOnExternal browser-scroll */

import {
  type AnnouncedArea,
  describeTranslation,
  PAGE_SLIDE_PROPERTY,
  type PageTops,
  readPageSlide,
  readSlideStillHeld,
} from './page-slide.core';

export const SETTLE_DELAY_MS = 400;

export interface SlidingPage extends EventTarget {
  readonly innerHeight: number;
  readonly visualViewport?: (EventTarget & AnnouncedArea & { readonly pageTop: number }) | null;
  readonly document: Pick<
    Document,
    'documentElement' | 'addEventListener' | 'body' | 'createElement'
  >;
  requestAnimationFrame(look: () => void): number;
}

function addFixedMarker(document: SlidingPage['document']): HTMLElement {
  const marker = document.createElement('div');
  marker.ariaHidden = 'true';
  marker.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;pointer-events:none';
  document.body.append(marker);
  return marker;
}

// @FollowsBlueprint injected-browser-api
export function followPageSlide(page: SlidingPage = window): void {
  // eslint-disable-next-line borso/no-visual-viewport-in-layout -- the one reader of the slide, which `pinned` takes back
  const area = page.visualViewport;
  if (area === null || area === undefined) return;
  const root = page.document.documentElement;
  const marker = addFixedMarker(page.document);
  const readTops = (): PageTops => ({
    documentTop: root.getBoundingClientRect().top,
    pageTop: area.pageTop,
    offsetTop: area.offsetTop,
    fixedTop: marker.getBoundingClientRect().top,
  });
  const takeBack = (slide: number): void =>
    root.style.setProperty(PAGE_SLIDE_PROPERTY, describeTranslation(slide));
  let isLookingNextFrame = false;
  const write = (): void => {
    const announced = readPageSlide(area, page.innerHeight);
    takeBack(readSlideStillHeld(announced, readTops()));
    if (announced === 0) return;
    lookNextFrame();
  };
  const lookNextFrame = (): void => {
    if (isLookingNextFrame) return;
    isLookingNextFrame = true;
    page.requestAnimationFrame(() => {
      isLookingNextFrame = false;
      write();
    });
  };
  const writeNowAndOnceSettled = (): void => {
    write();
    setTimeout(write, SETTLE_DELAY_MS);
  };
  write();
  area.addEventListener('scroll', write);
  area.addEventListener('resize', write);
  page.addEventListener('pageshow', writeNowAndOnceSettled);
  page.document.addEventListener('visibilitychange', writeNowAndOnceSettled);
}
