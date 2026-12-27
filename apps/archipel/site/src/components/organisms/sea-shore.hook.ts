import type { Point } from '@site/lib/board/board-geometry.core';
import type { Bounds } from '@site/lib/board/board-layout.core';
import { useKeptValue } from '@site/lib/kept-value.hook';
import { OPEN_SEA, publishSeaScene } from '@site/lib/sea/sea-scene.store';
import { useLayoutEffect } from 'react';
import { readViewport } from './board-camera.hook';
import { viewSeaThrough } from './sea-shore.core';

interface Shore {
  readonly land: readonly Point[];
  readonly widerSand: number;
  readonly whole: Bounds;
  readonly visible: Bounds;
  readonly frame: Element | null;
}

// @FollowsBlueprint hook-stateful-helper
export function useSeaShore(shown: Shore): void {
  const land = useKeptValue(shown.land);
  const whole = useKeptValue(shown.whole);
  const visible = useKeptValue(shown.visible);
  const { frame, widerSand } = shown;
  useLayoutEffect(() => {
    if (frame === null) return undefined;
    const publish = () => {
      publishSeaScene({
        land,
        widerSand,
        locate: () => viewSeaThrough(whole, visible, readViewport(frame)),
      });
    };
    publish();
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish);
    const boxesThatMoveIt = [frame, frame.parentElement].filter((box) => box !== null);
    boxesThatMoveIt.forEach((box) => sizes?.observe(box));
    return () => {
      sizes?.disconnect();
      publishSeaScene(OPEN_SEA);
    };
  }, [land, widerSand, whole, visible, frame]);
}
