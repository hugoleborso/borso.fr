import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { unprojectGround } from '@site/lib/board/board-tilt.utils';
import { blurGrid, clampInside, type Grid } from './sea-blur.utils';

export interface SeaMap extends Grid {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export const TEXELS_PER_UNIT = 17.5;
export const OPEN_SEA_DISTANCE = 20;
const MARGIN = 4;
const HALF_HEX_WIDTH = 0.5;
const SIDE_ACROSS = 0.5;
const SIDE_DOWN = Math.sqrt(1 - SIDE_ACROSS * SIDE_ACROSS);
const MIDDLE_OF_TEXEL = 0.5;
const SHORE_BLUR = 0.625;
const OFFSHORE_BLUR = 4.25;
const SHORE_ENDS = 0.307;
const OFFSHORE_STARTS = 0.793;

const OPEN_SEA: SeaMap = {
  left: 0,
  top: 0,
  width: 1,
  height: 1,
  columns: 1,
  rows: 1,
  values: Float32Array.of(OPEN_SEA_DISTANCE),
};

function measureAlongSides(point: Point, centre: Point): number {
  const across = Math.abs(point.x - centre.x);
  const down = Math.abs(point.y - centre.y);
  return Math.max(across, across * SIDE_ACROSS + down * SIDE_DOWN) - HALF_HEX_WIDTH;
}

function measureAsTheCrowFlies(point: Point, centre: Point): number {
  const across = point.x - centre.x;
  const down = point.y - centre.y;
  return Math.sqrt(across * across + down * down) - HALF_HEX_WIDTH;
}

function blend(distance: number): number {
  const share = Math.min(Math.max((distance - SHORE_ENDS) / (OFFSHORE_STARTS - SHORE_ENDS), 0), 1);
  return share * share * (1 + (1 - share) + (1 - share));
}

// @FollowsBlueprint utils-geometry
export function bakeSeaMap(land: readonly Point[], widerSand: number): SeaMap {
  if (land.length === 0) return OPEN_SEA;
  const tiles = land.map(unprojectGround);
  const across = tiles.map(({ x }) => x);
  const down = tiles.map(({ y }) => y);
  const reach = HEX_RADIUS + MARGIN;
  const left = Math.min(...across) - reach;
  const top = Math.min(...down) - reach;
  const columns = Math.ceil((Math.max(...across) + reach - left) * TEXELS_PER_UNIT);
  const rows = Math.ceil((Math.max(...down) + reach - top) * TEXELS_PER_UNIT);
  const survey = (measure: (point: Point, centre: Point) => number): Grid => ({
    columns,
    rows,
    values: Float32Array.from({ length: columns * rows }, (_, texel) => {
      const point = {
        x: left + ((texel % columns) + MIDDLE_OF_TEXEL) / TEXELS_PER_UNIT,
        y: top + (Math.floor(texel / columns) + MIDDLE_OF_TEXEL) / TEXELS_PER_UNIT,
      };
      let nearest = OPEN_SEA_DISTANCE;
      for (const tile of tiles) nearest = Math.min(nearest, measure(point, tile) - widerSand);
      return nearest;
    }),
  });
  const shore = blurGrid(survey(measureAlongSides), SHORE_BLUR, clampInside).values;
  const offshore = blurGrid(survey(measureAsTheCrowFlies), OFFSHORE_BLUR, clampInside).values;
  return {
    left,
    top,
    width: columns / TEXELS_PER_UNIT,
    height: rows / TEXELS_PER_UNIT,
    columns,
    rows,
    values: shore.map((near, texel) => {
      const share = blend(near);
      return near * (1 - share) + Number(offshore[texel]) * share;
    }),
  };
}
