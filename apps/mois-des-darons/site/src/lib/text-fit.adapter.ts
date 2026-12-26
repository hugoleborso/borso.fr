/** @DependsOnExternal browser-resize-observer */

import { selectLargestFit } from './text-fit.core';
import { fitAtEachResize } from './text-room.adapter';

const SMALLEST_READABLE_PIXELS = 12;
const CRAMPED_ATTRIBUTE = 'data-cramped';
const OVERFULL_ATTRIBUTE = 'data-overfull';

// @FollowsBlueprint ref-callback-browser-api
// eslint-disable-next-line borso/pure-functions-live-in-core-files -- writes the font size on the element and measures it, so it is not pure
export function fitText(text: HTMLElement | null, largestPixels: number): (() => void) | undefined {
  const box = text?.parentElement;
  if (!text || !box) return undefined;
  const { style } = text;
  const canHold = (size: number): boolean => {
    style.fontSize = `${size}px`;
    return text.scrollWidth <= box.clientWidth && text.offsetHeight <= box.clientHeight;
  };
  const fit = (): void => {
    text.removeAttribute(CRAMPED_ATTRIBUTE);
    text.removeAttribute(OVERFULL_ATTRIBUTE);
    const range = {
      smallest: SMALLEST_READABLE_PIXELS,
      largest: Math.min(largestPixels, box.clientHeight),
    };
    const isHeld = canHold(selectLargestFit(range, canHold));
    text.toggleAttribute(CRAMPED_ATTRIBUTE, !isHeld);
    text.toggleAttribute(OVERFULL_ATTRIBUTE, text.offsetHeight > box.clientHeight);
    const lineHeight = Number.parseFloat(getComputedStyle(text).lineHeight);
    const fittingLines = Math.max(1, Math.floor(box.clientHeight / lineHeight));
    style.setProperty('--fitting-lines', String(fittingLines));
  };
  return fitAtEachResize(fit, [box]);
}
