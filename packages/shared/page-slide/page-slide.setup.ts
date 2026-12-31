/** @DependsOnExternal browser-scroll */

import {
  type AnnouncedArea,
  describeTranslation,
  PAGE_SLIDE_PROPERTY,
  readPageSlide,
} from './page-slide.core';

export const SETTLE_DELAY_MS = 400;

export interface SlidingPage extends EventTarget {
  readonly innerHeight: number;
  readonly visualViewport?: (EventTarget & AnnouncedArea) | null;
  readonly document: Pick<Document, 'documentElement' | 'addEventListener'>;
}

// @FollowsBlueprint injected-browser-api
export function followPageSlide(page: SlidingPage = window): void {
  // eslint-disable-next-line borso/no-visual-viewport-in-layout -- the one reader of the slide, which `pinned` takes back
  const area = page.visualViewport;
  if (area === null || area === undefined) return;
  const write = (): void => {
    const translation = describeTranslation(readPageSlide(area, page.innerHeight));
    page.document.documentElement.style.setProperty(PAGE_SLIDE_PROPERTY, translation);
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
