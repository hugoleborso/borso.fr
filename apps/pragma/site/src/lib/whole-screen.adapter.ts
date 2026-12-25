/** @Feature shell */

import { keepScreenWithoutKeyboard } from './page-header-room.utils';

const TYPED_FIELD = ':is(input:not([type=checkbox], [type=radio], [type=range]), textarea):focus';

// @FollowsBlueprint ref-callback-browser-api
export function followWholeScreenHeight(): () => number {
  const page = document.documentElement;
  let screen = { width: page.clientWidth, height: page.clientHeight };
  window.addEventListener('resize', () => {
    const isTyping = document.querySelector(TYPED_FIELD) !== null;
    const current = { width: page.clientWidth, height: page.clientHeight };
    screen = keepScreenWithoutKeyboard(screen, current, isTyping);
  });
  return () => screen.height;
}
