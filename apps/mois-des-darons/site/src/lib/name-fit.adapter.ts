/** @DependsOnExternal browser-resize-observer */

import { selectNameScale } from './name-fit.core';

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
