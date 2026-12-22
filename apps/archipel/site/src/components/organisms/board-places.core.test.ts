import { describe, expect, it } from 'vitest';
import { buildFixtureView } from './board-fixtures.core';
import {
  locateAddress,
  locateSpot,
  requireEdgeLayout,
  requireTileLayout,
  requireVertexPoint,
} from './board-places.core';
import { composeBoardScene } from './board-scene.core';

const { layout } = composeBoardScene({
  view: buildFixtureView('base', 'midgame'),
  seatColours: [],
  shownTypes: null,
  movingFrom: null,
});

// @FollowsBlueprint test-pure-unit
describe('locateSpot', () => {
  it('finds a refused corner or edge on the board, and nothing for no spot or an unknown one', () => {
    const [vertex] = layout.vertices.entries();
    const [edge] = layout.edges.values();
    if (vertex === undefined || edge === undefined) throw new Error('no spot');
    expect(locateSpot(layout, { kind: 'vertex', vertex: vertex[0] })).toBe(vertex[1]);
    expect(locateSpot(layout, { kind: 'edge', edge: edge.id })).toBe(edge.middle);
    expect(locateSpot(layout, { kind: 'vertex', vertex: 9999 })).toBeNull();
    expect(locateSpot(layout, { kind: 'edge', edge: 9999 })).toBeNull();
    expect(locateSpot(layout, null)).toBeNull();
  });
});

describe('locateAddress', () => {
  it('finds a corner, the middle of an edge and the centre of a tile', () => {
    expect(locateAddress(layout, { kind: 'vertex', vertex: 3 })).toBe(
      requireVertexPoint(layout, 3),
    );
    expect(locateAddress(layout, { kind: 'edge', edge: 4 })).toBe(
      requireEdgeLayout(layout, 4).middle,
    );
    expect(locateAddress(layout, { kind: 'tile', tile: 5 })).toBe(
      requireTileLayout(layout, 5).centre,
    );
  });

  it('refuses a place the board does not have', () => {
    expect(() => requireVertexPoint(layout, 999)).toThrow(
      new RangeError('Nothing laid out at 999'),
    );
    expect(() => requireEdgeLayout(layout, 999)).toThrow(new RangeError('Nothing laid out at 999'));
    expect(() => requireTileLayout(layout, 999)).toThrow(
      new RangeError('No tile 999 on this board'),
    );
  });
});
