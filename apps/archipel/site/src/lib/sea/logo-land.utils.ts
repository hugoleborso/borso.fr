import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import type { Bounds } from '@site/lib/board/board-layout.core';
import { projectGround } from '@site/lib/board/board-tilt.utils';

const ROWS = [
  '1',
  '11',
  '111',
  '1111',
  '11011',
  '110011',
  '1111111',
  '11000011',
  '110000011',
] as const;
const LAND = '1';
const RADII_PER_ROW = 1.5;
const ROW_PITCH = RADII_PER_ROW * HEX_RADIUS;
const HALF = 2;
const PIXELS_PER_UNIT = 80;
const PICTURE = { left: -377, top: -313, width: 756, height: 634 } as const;

function centreOf(index: number, count: number): number {
  return index - (count - 1) / HALF;
}

// @FollowsBlueprint utils-geometry
export const LOGO_LAND: readonly Point[] = ROWS.flatMap((row, down) =>
  Array.from(row).flatMap((cell, across) =>
    cell === LAND
      ? [
          projectGround({
            x: centreOf(across, row.length),
            y: centreOf(down, ROWS.length) * ROW_PITCH,
          }),
        ]
      : [],
  ),
);

export const LOGO_BOUNDS: Bounds = {
  left: PICTURE.left / PIXELS_PER_UNIT,
  top: PICTURE.top / PIXELS_PER_UNIT,
  width: PICTURE.width / PIXELS_PER_UNIT,
  height: PICTURE.height / PIXELS_PER_UNIT,
};

export const LOGO_WIDER_SAND = 0.105;
