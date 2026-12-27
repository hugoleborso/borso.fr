/** @DependsOnExternal browser-animation-frame */
import type { SeaMode } from '@domain/table-entry.core';
import { bakeSeaMap } from './sea-map.utils';
import {
  decideSeaMode,
  isFrameDue,
  isLandNew,
  isSeaAnimated,
  pickWaveMoment,
} from './sea-mode.core';
import { openSeaPainter } from './sea-painter.adapter';
import {
  announceSeaMode,
  readSeaScene,
  type SeaScene,
  subscribeToSeaScene,
} from './sea-scene.store';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

// @FollowsBlueprint ref-callback-browser-api
export function attachLagoonSea(canvas: HTMLCanvasElement): () => void {
  const enter = (mode: SeaMode) => {
    canvas.setAttribute('data-sea', mode);
    announceSeaMode(mode);
    return mode;
  };
  const painter = openSeaPainter(canvas);
  if (painter === null) {
    enter('gradient');
    return () => undefined;
  }

  const lessMotion = window.matchMedia(REDUCED_MOTION_QUERY);
  const left = new AbortController();
  const { signal } = left;
  let isLost = false;
  const readMode = () => decideSeaMode({ canDraw: !isLost, wantsLessMotion: lessMotion.matches });
  let mode = enter(readMode());
  let bakedLand: SeaScene['land'] | null = null;
  let frame: number | null = null;
  let isStale = true;
  let paintedAt = 0;

  const paintFrame = (now: number) => {
    frame = null;
    const isPageHidden = document.hidden;
    const isDue = isFrameDue({ mode, isPageHidden, isStale, sinceLastFrame: now - paintedAt });
    if (isDue) {
      const scene = readSeaScene();
      const isShoreNew = isLandNew(scene.land, bakedLand);
      if (isShoreNew) painter.loadShore(bakeSeaMap(scene.land, scene.widerSand));
      bakedLand = scene.land;
      painter.paint(scene.locate(), pickWaveMoment(mode, now));
      paintedAt = now;
      isStale = false;
    }
    const isAnimated = isSeaAnimated({ mode, isPageHidden });
    if (isAnimated) askForFrame();
  };
  const askForFrame = () => {
    frame ??= requestAnimationFrame(paintFrame);
  };
  const paintAgain = () => {
    isStale = true;
    askForFrame();
  };
  const enterAgain = () => {
    mode = enter(readMode());
    paintAgain();
  };

  const stopReading = subscribeToSeaScene(paintAgain);
  const sizes = new ResizeObserver(paintAgain);
  sizes.observe(canvas);
  document.addEventListener('visibilitychange', paintAgain, { signal });
  document.addEventListener('animationend', paintAgain, { signal });
  lessMotion.addEventListener('change', enterAgain, { signal });
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      isLost = true;
      enterAgain();
    },
    { signal },
  );
  askForFrame();

  return () => {
    left.abort();
    stopReading();
    sizes.disconnect();
    if (frame !== null) cancelAnimationFrame(frame);
  };
}
