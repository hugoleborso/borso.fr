import type { Resource } from '@domain/board/board.types';
import type { Point } from './board-geometry.core';
import type { TerrainLook } from './board-layout.core';
import { type AtlasCell, type AtlasCut, cutCell, type SheetSize } from './figure-atlas.core';

export type SandPicture = 'beach' | 'sand' | 'shade';

export type SignPicture = 'sign-generic' | `sign-${Resource}`;

export type TilePicture = TerrainLook | SandPicture | SignPicture | 'mist' | 'token';

export const TILE_SHEET: SheetSize = { width: 2601, height: 1759 };

const PIXELS_PER_UNIT = 480;
const ONLY_COLUMN = 0;
const SLAB = { fromFoot: { x: -235, y: -241 }, width: 470, height: 500 } as const;
const SIGN = { fromFoot: { x: -123, y: -99 }, width: 268, height: 255 } as const;
const PIER = { x: 18.1, y: 1647, plank: 24.96, above: 52.5, height: 112 } as const;

const TILE_ATLAS: Readonly<Record<TilePicture, AtlasCell>> = {
  wood: { sheet: { x: 0, y: 0 }, ...SLAB },
  brick: { sheet: { x: 470, y: 0 }, ...SLAB },
  wheat: { sheet: { x: 940, y: 0 }, ...SLAB },
  wool: { sheet: { x: 1410, y: 0 }, ...SLAB },
  ore: { sheet: { x: 1880, y: 0 }, ...SLAB },
  desert: { sheet: { x: 0, y: 500 }, ...SLAB },
  gold: { sheet: { x: 470, y: 500 }, ...SLAB },
  beach: { sheet: { x: 940, y: 500 }, fromFoot: { x: -296, y: -283 }, width: 592, height: 610 },
  sand: { sheet: { x: 1532, y: 500 }, fromFoot: { x: -290, y: -279 }, width: 580, height: 593 },
  shade: { sheet: { x: 2112, y: 500 }, fromFoot: { x: -230, y: -224 }, width: 489, height: 506 },
  mist: { sheet: { x: 0, y: 1110 }, fromFoot: { x: -258, y: -246 }, width: 547, height: 537 },
  token: { sheet: { x: 547, y: 1110 }, fromFoot: { x: -123, y: -122 }, width: 257, height: 246 },
  'sign-generic': { sheet: { x: 804, y: 1110 }, ...SIGN },
  'sign-wood': { sheet: { x: 1072, y: 1110 }, ...SIGN },
  'sign-brick': { sheet: { x: 1341, y: 1110 }, ...SIGN },
  'sign-wheat': { sheet: { x: 1610, y: 1110 }, ...SIGN },
  'sign-wool': { sheet: { x: 1878, y: 1110 }, ...SIGN },
  'sign-ore': { sheet: { x: 2147, y: 1110 }, ...SIGN },
};

// @FollowsBlueprint core-lookup-table
export function cutTilePicture(picture: TilePicture, centre: Point, scale = 1): AtlasCut {
  return cutCell(TILE_ATLAS[picture], {
    foot: centre,
    pixelsPerUnit: PIXELS_PER_UNIT / scale,
    column: ONLY_COLUMN,
  });
}

export function cutPierPicture(start: number, planks: number): AtlasCut {
  const width = planks * PIER.plank;
  return {
    x: start,
    y: -PIER.above / PIXELS_PER_UNIT,
    width: width / PIXELS_PER_UNIT,
    height: PIER.height / PIXELS_PER_UNIT,
    viewBox: `${PIER.x} ${PIER.y} ${width} ${PIER.height}`,
  };
}
