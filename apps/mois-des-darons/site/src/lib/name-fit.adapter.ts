/** @DependsOnExternal browser-resize-observer */

import { selectNamePixels } from './name-fit.core';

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
  fit();
  const canObserve = typeof window.ResizeObserver === 'function';
  if (!canObserve) return undefined;
  const observer = new ResizeObserver(fit);
  observer.observe(row);
  observer.observe(name);
  document.fonts.addEventListener('loadingdone', fit);
  return () => {
    observer.disconnect();
    document.fonts.removeEventListener('loadingdone', fit);
  };
}
