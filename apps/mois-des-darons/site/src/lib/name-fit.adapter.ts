/** @DependsOnExternal browser-resize-observer */

import { selectNamePixels } from './name-fit.core';
import { fitAtEachResize } from './text-room.adapter';

// @FollowsBlueprint ref-callback-browser-api
export function fitName(name: HTMLElement | null): (() => void) | undefined {
  const row = name?.parentElement;
  if (!name || !row) return undefined;
  const { style } = name;
  const fit = (): void => {
    style.fontSize = '';
    const fontPixels = Number.parseFloat(getComputedStyle(name).fontSize);
    const fitted = selectNamePixels({
      room: name.clientWidth,
      nameWidth: name.scrollWidth,
      fontPixels,
    });
    const isShrunk = fitted !== fontPixels;
    if (isShrunk) style.fontSize = `${fitted}px`;
  };
  return fitAtEachResize(fit, [row, name]);
}
