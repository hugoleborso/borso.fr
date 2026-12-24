/** @DependsOnExternal browser-resize-observer */

import { selectNameScale } from './name-fit.core';
import { fitAtEachResize } from './text-room.adapter';

// @FollowsBlueprint ref-callback-browser-api
export function fitName(name: HTMLElement | null): (() => void) | undefined {
  const row = name?.parentElement;
  if (!name || !row) return undefined;
  const { style } = name;
  const fit = (): void => {
    style.fontSize = '';
    const scale = selectNameScale(name.clientWidth, name.scrollWidth);
    if (scale === 1) return;
    style.fontSize = `${Number.parseFloat(getComputedStyle(name).fontSize) * scale}px`;
  };
  return fitAtEachResize(fit, [row, name]);
}
