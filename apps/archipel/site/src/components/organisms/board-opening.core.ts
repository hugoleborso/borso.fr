import type { Point } from '@site/lib/board/board-geometry.core';
import type { Bounds, PortLayout } from '@site/lib/board/board-layout.core';
import {
  measureSmallestFont,
  measureTagScale,
  measureTokenRadius,
} from '@site/lib/board/board-legibility.core';
import { isOverlapping, type TagBox } from '@site/lib/board/figure-box.utils';
import { steerTagsClear } from '@site/lib/board/port-tag-steering.core';
import { boxDrawnPieces } from './board-obstacles.core';
import type { BoardScene } from './board-scene.core';
import { computeFit, type Viewport } from './board-viewport.core';

export const CONTROL_KEEP_OUT_PIXELS = {
  menu: { width: 64, height: 64 },
  dice: { width: 108, height: 46 },
  action: { width: 76, height: 96 },
  spectators: { width: 56, height: 44 },
} as const;
const SCALE_OF = { whole: 1, smaller: 0.95, smallest: 0.9 };
const OPENING_SCALES = Object.values(SCALE_OF);
const STEPS_ACROSS_THE_ROOM = 10;
const CENTRED = 0.5;
const SHARES_OF_THE_ROOM = Array.from(
  { length: STEPS_ACROSS_THE_ROOM + 1 },
  (_, step) => step / STEPS_ACROSS_THE_ROOM,
);
const HALF = 2;

// @FollowsBlueprint utils-geometry
export function measureControlKeepOuts(opened: Bounds, viewport: Viewport): TagBox[] {
  const { pixelsPerUnit } = computeFit(opened, viewport);
  const boxAt = (
    pixels: { readonly width: number; readonly height: number },
    corner: { readonly across: 0 | 1; readonly down: 0 | 1 },
  ): TagBox => {
    const width = pixels.width / pixelsPerUnit;
    const height = pixels.height / pixelsPerUnit;
    return {
      centre: {
        x: opened.left + width / HALF + (opened.width - width) * corner.across,
        y: opened.top + height / HALF + (opened.height - height) * corner.down,
      },
      width,
      height,
    };
  };
  const { menu, dice, action, spectators } = CONTROL_KEEP_OUT_PIXELS;
  return [
    boxAt(menu, { across: 0, down: 0 }),
    boxAt(dice, { across: 1, down: 0 }),
    boxAt(action, { across: 1, down: 1 }),
    boxAt(spectators, { across: 0, down: 1 }),
  ];
}

export function countHiddenNumbers(
  opened: Bounds,
  numbers: readonly Point[],
  viewport: Viewport,
): number {
  const { pixelsPerUnit } = computeFit(opened, viewport);
  const side = measureTokenRadius(measureSmallestFont(pixelsPerUnit)) * HALF;
  const controls = measureControlKeepOuts(opened, viewport);
  return numbers.filter((centre) =>
    controls.some((control) => isOverlapping({ centre, width: side, height: side }, control)),
  ).length;
}

function listOpenings(bounds: Bounds, viewport: Viewport): Bounds[] {
  const { pixelsPerUnit } = computeFit(bounds, viewport);
  return OPENING_SCALES.flatMap((scale) => {
    const width = viewport.width / (pixelsPerUnit * scale);
    const height = viewport.height / (pixelsPerUnit * scale);
    return SHARES_OF_THE_ROOM.flatMap((above) =>
      SHARES_OF_THE_ROOM.map((before) => ({
        left: bounds.left - (width - bounds.width) * before,
        top: bounds.top - (height - bounds.height) * above,
        width,
        height,
        away: Math.hypot(before - CENTRED, above - CENTRED),
      })),
    )
      .toSorted((left, right) => left.away - right.away)
      .map(({ away: _away, ...opened }) => opened);
  });
}

export function frameOpening(
  bounds: Bounds,
  numbers: readonly Point[],
  viewport: Viewport,
): Bounds {
  let best = { opened: bounds, hidden: Infinity };
  for (const opened of listOpenings(bounds, viewport)) {
    const hidden = countHiddenNumbers(opened, numbers, viewport);
    if (hidden < best.hidden) best = { opened, hidden };
  }
  return best.opened;
}

export interface OpenedBoard {
  readonly opened: Bounds;
  readonly smallestFont: number;
  readonly ports: readonly PortLayout[];
}

export function openBoard(
  scene: Pick<BoardScene, 'layout' | 'figures' | 'merchant'>,
  viewport: Viewport | null,
): OpenedBoard {
  const { layout } = scene;
  if (viewport === null || viewport.width * viewport.height === 0)
    return { opened: layout.bounds, smallestFont: 0, ports: layout.ports };
  const opened = frameOpening(layout.bounds, layout.landCentres, viewport);
  const smallestFont = measureSmallestFont(computeFit(opened, viewport).pixelsPerUnit);
  const { ports } = steerTagsClear(
    { ...layout, figureBoxes: boxDrawnPieces(scene) },
    measureControlKeepOuts(opened, viewport),
    {
      frame: opened,
      tagScale: measureTagScale(smallestFont),
      tokenRadius: measureTokenRadius(smallestFont),
    },
  );
  return { opened, smallestFont, ports };
}
