import type { Point } from '@site/lib/board/board-geometry.core';
import type { Bounds, BoardLayout } from '@site/lib/board/board-layout.core';
import {
  measureSmallestFont,
  measureTagScale,
  measureTokenRadius,
} from '@site/lib/board/board-legibility.core';
import { isWithin, type Shape, traceBox } from '@site/lib/board/board-shape.utils';
import { standPorts, type PortLayout } from '@site/lib/board/port-placing.core';
import { anchorPirate, outlinePieces } from './board-obstacles.core';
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
const NUMBER_WEIGHT = 100;
const HALF = 2;

// @FollowsBlueprint utils-geometry
export function measureControlKeepOuts(opened: Bounds, viewport: Viewport): Shape[] {
  const { pixelsPerUnit } = computeFit(opened, viewport);
  const boxAt = (
    pixels: { readonly width: number; readonly height: number },
    corner: { readonly across: 0 | 1; readonly down: 0 | 1 },
  ): Shape => {
    const width = pixels.width / pixelsPerUnit;
    const height = pixels.height / pixelsPerUnit;
    return traceBox({
      centre: {
        x: opened.left + width / HALF + (opened.width - width) * corner.across,
        y: opened.top + height / HALF + (opened.height - height) * corner.down,
      },
      width,
      height,
    });
  };
  const { menu, dice, action, spectators } = CONTROL_KEEP_OUT_PIXELS;
  return [
    boxAt(menu, { across: 0, down: 0 }),
    boxAt(dice, { across: 1, down: 0 }),
    boxAt(action, { across: 1, down: 1 }),
    boxAt(spectators, { across: 0, down: 1 }),
  ];
}

export function countHidden(opened: Bounds, centres: readonly Point[], viewport: Viewport): number {
  const { pixelsPerUnit } = computeFit(opened, viewport);
  const radius = measureTokenRadius(measureSmallestFont(pixelsPerUnit));
  const controls = measureControlKeepOuts(opened, viewport);
  return centres.filter((centre) => controls.some((control) => isWithin(centre, radius, control)))
    .length;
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
  { bounds, landCentres, ports }: Pick<BoardLayout, 'bounds' | 'landCentres' | 'ports'>,
  viewport: Viewport,
): Bounds {
  const seaCentres = ports.map((port) => port.sea);
  let best = { opened: bounds, hidden: Infinity };
  for (const opened of listOpenings(bounds, viewport)) {
    const hidden =
      countHidden(opened, landCentres, viewport) * NUMBER_WEIGHT +
      countHidden(opened, seaCentres, viewport);
    if (hidden < best.hidden) best = { opened, hidden };
    // Stryker disable next-line ConditionalExpression: equivalent mutant, no later opening can hide less than nothing.
    if (hidden === 0) break;
  }
  return best.opened;
}

export interface BoardOpening {
  readonly opened: Bounds;
  readonly smallestFont: number;
  readonly controls: readonly Shape[];
}

export interface OpenedBoard extends BoardOpening {
  readonly ports: readonly PortLayout[];
}

export function openLayout(layout: BoardLayout, viewport: Viewport | null): BoardOpening {
  const isMeasured = viewport !== null && viewport.width * viewport.height > 0;
  if (!isMeasured) return { opened: layout.bounds, smallestFont: 0, controls: [] };
  const opened = frameOpening(layout, viewport);
  return {
    opened,
    smallestFont: measureSmallestFont(computeFit(opened, viewport).pixelsPerUnit),
    controls: measureControlKeepOuts(opened, viewport),
  };
}

export function openBoard(
  scene: Pick<BoardScene, 'layout' | 'drawsSea' | 'figures' | 'merchant'>,
  viewport: Viewport | null,
  opening: BoardOpening = openLayout(scene.layout, viewport),
): OpenedBoard {
  const { layout } = scene;
  const { opened, smallestFont, controls } = opening;
  const ports = standPorts(layout.ports, {
    frame: opened,
    tagScale: measureTagScale(smallestFont),
    tokenRadius: measureTokenRadius(smallestFont),
    keepsToItsTile: scene.drawsSea,
    landCentres: layout.landCentres,
    pieces: outlinePieces(scene),
    pirate: anchorPirate(scene.figures),
    controls,
  });
  return { ...opening, ports };
}
