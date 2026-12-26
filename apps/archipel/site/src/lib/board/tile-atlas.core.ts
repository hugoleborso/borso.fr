import type { Point } from './board-geometry.core';
import type { TerrainLook } from './board-layout.core';
import { type AtlasCell, type AtlasCut, cutCell, type SheetSize } from './figure-atlas.core';

export type SandPicture = 'beach' | 'sand' | 'shade';

export type TilePicture = TerrainLook | SandPicture;

export const TILE_SHEET: SheetSize = { width: 2601, height: 1110 };

const PIXELS_PER_UNIT = 480;
const ONLY_COLUMN = 0;
const SLAB = { fromFoot: { x: -235, y: -241 }, width: 470, height: 500 } as const;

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
};

// @FollowsBlueprint core-lookup-table
export function cutTilePicture(picture: TilePicture, centre: Point): AtlasCut {
  return cutCell(TILE_ATLAS[picture], {
    foot: centre,
    pixelsPerUnit: PIXELS_PER_UNIT,
    column: ONLY_COLUMN,
  });
}
