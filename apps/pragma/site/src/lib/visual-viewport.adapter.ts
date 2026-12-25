/** @Feature shell */

import { debounce } from './debounce.utils';
import { SETTLE_DELAY_MS, visibleSpanOf } from './screen-placement.core';

export const BOTTOM_GAP_PROPERTY = '--visual-viewport-bottom-gap';

export interface VisibleArea extends EventTarget {
  readonly offsetTop: number;
  readonly height: number;
}

export interface ViewportHost extends EventTarget {
  readonly innerHeight: number;
  readonly visualViewport: VisibleArea | null;
  readonly document: Pick<Document, 'documentElement' | 'addEventListener'>;
}

/** @DependsOnExternal browser-scroll */
// @FollowsBlueprint injected-browser-api
export function pinBottomBarsToVisualViewport(host: ViewportHost = window): void {
  const visualViewport = host.visualViewport;
  if (visualViewport === null) return;
  const writeBottomGap = (): void => {
    const visible = visibleSpanOf(visualViewport, host.innerHeight);
    const bottomGap = visible === null ? 0 : host.innerHeight - visible.bottom;
    host.document.documentElement.style.setProperty(BOTTOM_GAP_PROPERTY, `${bottomGap}px`);
  };
  const writeOnceSettled = debounce(writeBottomGap, SETTLE_DELAY_MS);
  const followVisibleArea = (): void => {
    writeBottomGap();
    writeOnceSettled();
  };
  writeBottomGap();
  visualViewport.addEventListener('resize', followVisibleArea);
  visualViewport.addEventListener('scroll', followVisibleArea);
  host.addEventListener('resize', followVisibleArea);
  host.addEventListener('pageshow', followVisibleArea);
  host.document.addEventListener('visibilitychange', followVisibleArea);
}
