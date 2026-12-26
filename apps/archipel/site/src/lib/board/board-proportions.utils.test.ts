import { describe, expect, it } from 'vitest';
import { MARK } from './board-proportions.utils';

function listNumbers(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.values(value).flatMap(listNumbers);
}

// @FollowsBlueprint test-pure-unit
describe('MARK', () => {
  it('holds only finite proportions', () => {
    const proportions = listNumbers(MARK);
    expect(proportions.length).toBeGreaterThan(0);
    expect(proportions.every(Number.isFinite)).toBe(true);
  });

  it('gives a larger piece a larger disc, and the chosen spot a stronger mark than a possible one', () => {
    const { radius } = MARK.disc;
    expect(radius.city).toBeGreaterThan(radius.settlement);
    expect(radius['walled-city']).toBeGreaterThan(radius.city);
    expect(MARK.brassTile.chosenBrass).toBeGreaterThan(MARK.brassTile.brass);
    expect(MARK.lampEdge.chosen.halo).toBeGreaterThan(MARK.lampEdge.occupied.halo);
    expect(MARK.lampEdge.occupied.halo).toBeGreaterThan(MARK.lampEdge.open.halo);
  });

  it('gives the tiles and the number tokens a thickness the light tells apart', () => {
    expect(MARK.tile.thickness).toBeGreaterThan(MARK.token.thickness);
    expect(MARK.token.thickness).toBeGreaterThan(0);
  });

  it('draws a port smaller than a number token on the base board', () => {
    const { port, token } = MARK;
    expect(port.radius * port.scale.base).toBeLessThan(token.radius * token.scale.base);
  });

  it('keeps every tile layer inside the sand', () => {
    expect(MARK.tile.face).toBeLessThan(MARK.tile.beach.radius);
    expect(MARK.tile.beach.drop).toBeLessThan(MARK.tile.thickness);
  });
});
