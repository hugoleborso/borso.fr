import { describe, expect, it } from 'vitest';
import { HEX_RADIUS, listHexCorners } from './board-geometry.core';
import type { AtlasCut } from './figure-atlas.core';
import { MARK } from './board-proportions.utils';
import { PLANK_PITCH } from './board-pier.utils';
import { cutPierPicture, cutTilePicture, TILE_SHEET, type TilePicture } from './tile-atlas.core';

const TERRAINS = ['wood', 'brick', 'wheat', 'wool', 'ore', 'desert', 'gold'] as const;
const SAND = ['beach', 'sand', 'shade'] as const;
const SIGNS = [
  'sign-generic',
  'sign-wood',
  'sign-brick',
  'sign-wheat',
  'sign-wool',
  'sign-ore',
] as const;
const PICTURES: readonly TilePicture[] = [...TERRAINS, ...SAND, ...SIGNS, 'mist', 'token'];
const LONGEST_PIER = 30;
const ORIGIN = { x: 0, y: 0 };
const PIXEL_DIGITS = 3;

function readCell({ viewBox }: AtlasCut) {
  const [left = 0, top = 0, width = 0, height = 0] = viewBox.split(' ').map(Number);
  return { left, top, right: left + width, bottom: top + height };
}

// @FollowsBlueprint test-pure-unit
describe('the tile atlas', () => {
  it('gives every picture a cell of its own inside the sheet', () => {
    const cells = [
      ...PICTURES.map((picture) => cutTilePicture(picture, ORIGIN)),
      cutPierPicture(0, LONGEST_PIER),
    ].map(readCell);
    for (const [index, cell] of cells.entries()) {
      expect(cell.right).toBeLessThanOrEqual(TILE_SHEET.width);
      expect(cell.bottom).toBeLessThanOrEqual(TILE_SHEET.height);
      for (const other of cells.slice(index + 1)) {
        const areApart =
          cell.right <= other.left ||
          other.right <= cell.left ||
          cell.bottom <= other.top ||
          other.bottom <= cell.top;
        expect(areApart).toBe(true);
      }
    }
  });

  it('sets a picture around the centre of its tile, at the scale it was rendered', () => {
    const cut = cutTilePicture('gold', { x: 2, y: 3 });
    expect(cut.viewBox).toBe('470 500 470 500');
    expect(cut.x).toBeCloseTo(2 - 235 / 480, PIXEL_DIGITS);
    expect(cut.y).toBeCloseTo(3 - 241 / 480, PIXEL_DIGITS);
    expect(cut.width).toBeCloseTo(470 / 480, PIXEL_DIGITS);
    expect(cut.height).toBeCloseTo(500 / 480, PIXEL_DIGITS);
  });

  it('grows a picture around its foot, from the same cell of the sheet', () => {
    const [drawn, doubled] = [1, 2].map((scale) => cutTilePicture('token', { x: 2, y: 3 }, scale));
    if (drawn === undefined || doubled === undefined) throw new Error('no picture');
    expect(doubled.viewBox).toBe(drawn.viewBox);
    expect(doubled.x - 2).toBeCloseTo((drawn.x - 2) * 2, PIXEL_DIGITS);
    expect(doubled.height).toBeCloseTo(drawn.height * 2, PIXEL_DIGITS);
  });

  it('cuts as many planks of the pier as asked, across the line it is laid on', () => {
    const cut = cutPierPicture(0.2, 4);
    expect(cut.viewBox).toBe('18.1 1647 99.84 112');
    expect(cut.x).toBe(0.2);
    expect(cut.width).toBeCloseTo(4 * PLANK_PITCH, PIXEL_DIGITS);
    expect(cut.y).toBeCloseTo(-52.5 / 480, PIXEL_DIGITS);
    expect(cut.height).toBeCloseTo(112 / 480, PIXEL_DIGITS);
  });

  it.each(TERRAINS)('covers the whole face of a tile with the picture of %s', (terrain) => {
    const cut = cutTilePicture(terrain, ORIGIN);
    for (const corner of listHexCorners(ORIGIN, HEX_RADIUS * MARK.tile.face)) {
      expect(corner.x).toBeGreaterThan(cut.x);
      expect(corner.x).toBeLessThan(cut.x + cut.width);
      expect(corner.y).toBeGreaterThan(cut.y);
      expect(corner.y).toBeLessThan(cut.y + cut.height);
    }
  });
});
