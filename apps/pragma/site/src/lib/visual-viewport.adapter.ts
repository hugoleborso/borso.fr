/** @Feature shell */

import { SHORT_PHONE_HEIGHT_PX } from '@borso/shared/interface/design-system';

export const BOTTOM_GAP_PROPERTY = '--visual-viewport-bottom-gap';

export const SHORT_SCREEN_ATTRIBUTE = 'data-short-screen';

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
    const keyboardHeight = Math.max(host.innerHeight - visualViewport.height, 0);
    const scrolledOverKeyboard = Math.min(Math.max(visualViewport.offsetTop, 0), keyboardHeight);
    const bottomGap = host.innerHeight - scrolledOverKeyboard - visualViewport.height;
    const { documentElement } = host.document;
    documentElement.style.setProperty(BOTTOM_GAP_PROPERTY, `${bottomGap}px`);
    documentElement.toggleAttribute(
      SHORT_SCREEN_ATTRIBUTE,
      visualViewport.height < SHORT_PHONE_HEIGHT_PX,
    );
  };
  writeBottomGap();
  visualViewport.addEventListener('resize', writeBottomGap);
  visualViewport.addEventListener('scroll', writeBottomGap);
  host.addEventListener('resize', writeBottomGap);
  host.addEventListener('pageshow', writeBottomGap);
  host.document.addEventListener('visibilitychange', writeBottomGap);
}
