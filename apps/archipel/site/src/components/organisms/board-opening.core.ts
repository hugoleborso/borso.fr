import type { Point } from '@site/lib/board/board-geometry.core';
import type { Bounds, BoardLayout, BoardSize } from '@site/lib/board/board-layout.core';
import {
  measurePortScale,
  measureSmallestFont,
  measureTokenRadius,
} from '@site/lib/board/board-legibility.core';
import { measureNearestBerth } from '@site/lib/board/board-port.utils';
import { isWithin, type Shape, traceBox } from '@site/lib/board/board-shape.utils';
import {
  standPorts,
  type PortLayout,
  type TracedLand,
  traceLand,
} from '@site/lib/board/port-placing.core';
import { anchorPirate, outlinePieces } from './board-obstacles.core';
import type { BoardScene } from './board-scene.core';
import { computeFit, type Viewport } from './board-viewport.core';

export const CONTROL_KEEP_OUT_PIXELS = {
  phone: {
    menu: { width: 206, height: 49 },
    dice: { width: 118, height: 45 },
    spectators: { width: 56, height: 44 },
  },
  wide: {
    menu: { width: 268, height: 69 },
    dice: { width: 170, height: 65 },
    spectators: { width: 56, height: 44 },
  },
} as const;
export const NARROWEST_WIDE_BOARD_PIXELS = 600;
const SCALE_OF = {
  whole: 1,
  largest: 0.95,
  larger: 0.9,
  large: 0.85,
  medium: 0.8,
  small: 0.75,
  smaller: 0.7,
  smallest: 0.66,
};
const OPENING_SCALES = Object.values(SCALE_OF);
const STEPS_ACROSS_THE_ROOM = 10;
const CENTRED = 0.5;
const SHARES_OF_THE_ROOM = Array.from(
  { length: STEPS_ACROSS_THE_ROOM + 1 },
  (_, step) => step / STEPS_ACROSS_THE_ROOM,
);
const SLIDES_NEAREST_THE_CENTRE_FIRST = SHARES_OF_THE_ROOM.flatMap((above) =>
  SHARES_OF_THE_ROOM.map((before) => ({
    above,
    before,
    away: Math.hypot(before - CENTRED, above - CENTRED),
  })),
).toSorted((left, right) => left.away - right.away);
const NUMBER_WEIGHT = 100;
const HALF = 2;

// @FollowsBlueprint utils-geometry
export function measureControlKeepOuts(
  opened: Bounds,
  viewport: Viewport,
  hasControls = true,
): Shape[] {
  if (!hasControls) return [];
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
  const isWide = viewport.width >= NARROWEST_WIDE_BOARD_PIXELS;
  const { menu, dice, spectators } = CONTROL_KEEP_OUT_PIXELS[isWide ? 'wide' : 'phone'];
  return [
    boxAt(menu, { across: 0, down: 0 }),
    boxAt(dice, { across: 1, down: 0 }),
    boxAt(spectators, { across: 0, down: 1 }),
  ];
}

interface MarkedCentres {
  readonly size: BoardSize;
  readonly centres: readonly Point[];
  readonly mark: 'number' | 'port';
}

const ROOM_OF_MARK = {
  number: measureTokenRadius,
  port: (size: BoardSize, smallestFont: number) =>
    measureNearestBerth(measurePortScale(size, smallestFont)),
};

function measureMargin({ x, y }: Point, { left, top, width, height }: Bounds): number {
  return Math.min(x - left, left + width - x, y - top, top + height - y);
}

export function countHidden(
  opened: Bounds,
  { size, centres, mark }: MarkedCentres,
  viewport: Viewport,
  controls: readonly Shape[] = measureControlKeepOuts(opened, viewport),
): number {
  const smallestFont = measureSmallestFont(computeFit(opened, viewport).pixelsPerUnit);
  const radius = ROOM_OF_MARK[mark](size, smallestFont);
  return centres.filter(
    (centre) =>
      measureMargin(centre, opened) < radius ||
      controls.some((control) => isWithin(centre, radius, control)),
  ).length;
}

function* walkOpenings(bounds: Bounds, viewport: Viewport): Generator<Bounds> {
  const { pixelsPerUnit } = computeFit(bounds, viewport);
  for (const scale of OPENING_SCALES) {
    const width = viewport.width / (pixelsPerUnit * scale);
    const height = viewport.height / (pixelsPerUnit * scale);
    for (const { above, before } of SLIDES_NEAREST_THE_CENTRE_FIRST)
      yield {
        left: bounds.left - (width - bounds.width) * before,
        top: bounds.top - (height - bounds.height) * above,
        width,
        height,
      };
  }
}

export function frameOpening(
  {
    size,
    bounds,
    landCentres,
    ports,
  }: Pick<BoardLayout, 'size' | 'bounds' | 'landCentres' | 'ports'>,
  viewport: Viewport,
  hasControls = true,
): Bounds {
  const seaCentres = ports.map((port) => port.sea);
  let best = { opened: bounds, hidden: Infinity };
  for (const opened of walkOpenings(bounds, viewport)) {
    const controls = measureControlKeepOuts(opened, viewport, hasControls);
    const count = (centres: readonly Point[], mark: MarkedCentres['mark']) =>
      countHidden(opened, { size, centres, mark }, viewport, controls);
    const hidden = count(landCentres, 'number') * NUMBER_WEIGHT + count(seaCentres, 'port');
    if (hidden < best.hidden) best = { opened, hidden };
    // Stryker disable next-line ConditionalExpression: equivalent mutant, no later opening can hide less than nothing.
    if (hidden === 0) break;
  }
  return best.opened;
}

export interface BoardOpening {
  readonly opened: Bounds;
  readonly smallestFont: number;
  readonly tokenRadius: number;
  readonly controls: readonly Shape[];
  readonly land: TracedLand;
}

export interface OpenedBoard extends BoardOpening {
  readonly ports: readonly PortLayout[];
}

export function openLayout(
  layout: BoardLayout,
  viewport: Viewport | null,
  hasControls = true,
): BoardOpening {
  const isMeasured = viewport !== null && viewport.width * viewport.height > 0;
  if (!isMeasured) {
    const tokenRadius = measureTokenRadius(layout.size, 0);
    const land = traceLand(layout.landCentres, tokenRadius);
    return { opened: layout.bounds, smallestFont: 0, tokenRadius, controls: [], land };
  }
  const opened = frameOpening(layout, viewport, hasControls);
  const smallestFont = measureSmallestFont(computeFit(opened, viewport).pixelsPerUnit);
  const tokenRadius = measureTokenRadius(layout.size, smallestFont);
  return {
    opened,
    smallestFont,
    tokenRadius,
    controls: measureControlKeepOuts(opened, viewport, hasControls),
    land: traceLand(layout.landCentres, tokenRadius),
  };
}

export function openBoard(
  scene: Pick<BoardScene, 'layout' | 'drawsSea' | 'figures' | 'merchant'>,
  viewport: Viewport | null,
  opening: BoardOpening = openLayout(scene.layout, viewport),
): OpenedBoard {
  const { layout } = scene;
  const { opened, smallestFont, controls, land } = opening;
  const ports = standPorts(layout.ports, {
    frame: opened,
    scale: measurePortScale(layout.size, smallestFont),
    keepsToItsTile: scene.drawsSea,
    land,
    pieces: outlinePieces(scene),
    pirate: anchorPirate(scene.figures),
    controls,
  });
  return { ...opening, ports };
}
