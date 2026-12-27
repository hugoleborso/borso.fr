import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { projectGround } from '@site/lib/board/board-tilt.utils';
import { describe, expect, it } from 'vitest';
import { LOGO_BOUNDS, LOGO_LAND, LOGO_WIDER_SAND } from './logo-land.utils';

const TILES = readFileSync(
  fileURLToPath(new URL('../../../../art/figures/tiles.py', import.meta.url)),
  'utf8',
);
const RENDERED_ROWS = [
  ...(/^LOGO_ROWS=\((.+)\)$/m.exec(TILES)?.[1] ?? '').matchAll(/'([01]+)'/g),
].map(([, row = '']) => row);
const RENDERED_TERRAINS = /^LOGO_TERRAINS='(.+)'\.split/m.exec(TILES)?.[1]?.split(' ') ?? [];
const BOARD_BEACH = Number(/^def beach\(\): prism_z\(rounded\(R\*([\d.]+)/m.exec(TILES)?.[1]);
const LOGO_BEACH = Number(/prism_z\(rounded\(R\*([\d.]+),\.2\),SEABED,SAND\+/.exec(TILES)?.[1]);
const ROW_PITCH = 1.5 / Math.sqrt(3);

// @FollowsBlueprint test-pure-unit
describe('the land of the large logo', () => {
  it('has a tile where the picture has one, and water in the holes of the letter', () => {
    const rendered = RENDERED_ROWS.flatMap((row, down) =>
      Array.from(row).flatMap((cell, across) =>
        cell === '1' ? [{ x: across - (row.length - 1) / 2, y: (down - 4) * ROW_PITCH }] : [],
      ),
    );
    expect(rendered).toHaveLength(RENDERED_TERRAINS.length);
    expect(LOGO_LAND).toHaveLength(33);
    for (const [index, centre] of rendered.map(projectGround).entries()) {
      expect(LOGO_LAND[index]?.x).toBeCloseTo(centre.x, 9);
      expect(LOGO_LAND[index]?.y).toBeCloseTo(centre.y, 9);
    }
  });

  it('lies whole inside its picture, its beach included', () => {
    const { left, top, width, height } = LOGO_BOUNDS;
    const beach = 0.71;
    expect(left).toBeCloseTo(-4 - beach, 1);
    expect(left + width).toBeCloseTo(4 + beach, 1);
    const pointOfTheBeach = 0.69;
    for (const { y } of LOGO_LAND) {
      expect(y - pointOfTheBeach).toBeGreaterThan(top);
      expect(y + pointOfTheBeach).toBeLessThan(top + height);
    }
  });

  it('has a beach wider than a board, by what the picture shows', () => {
    expect(LOGO_WIDER_SAND).toBeCloseTo((LOGO_BEACH - BOARD_BEACH) / 2, 9);
  });
});
