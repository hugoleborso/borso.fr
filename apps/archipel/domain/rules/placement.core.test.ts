import { describe, expect, it } from 'vitest';
import { requireTile } from '../board/board-graph.core';
import { isSeaTile } from '../board/coast.core';
import { listPathEdges, makeLobby, withBuilding, withRoads } from './game-fixture.test-utils';
import {
  isEdgeOnNetwork,
  isVertexOnNetwork,
  refuseRoadSpot,
  refuseSettlementSpot,
} from './placement.core';

// @FollowsBlueprint test-pure-unit
describe('refuseSettlementSpot', () => {
  it('accepts a free land corner with free neighbours', () => {
    expect(refuseSettlementSpot(makeLobby(), 30)).toBeNull();
  });

  it('refuses a corner the board lacks or one that touches only sea', () => {
    const sea = makeLobby({ expansions: ['sea'] });
    const open = sea.board.vertices.find((vertex) =>
      vertex.tiles.every((tile) => isSeaTile(requireTile(sea.board, tile))),
    );
    expect(refuseSettlementSpot(makeLobby(), 54)).toBe('spot-not-legal');
    expect(refuseSettlementSpot(sea, open?.id ?? -1)).toBe('spot-not-legal');
  });

  it('refuses a taken corner, then one beside a building', () => {
    const built = withBuilding(makeLobby(), 1, 30);
    expect(refuseSettlementSpot(built, 30)).toBe('spot-taken');
    expect(refuseSettlementSpot(built, 29)).toBe('distance-rule');
    expect(refuseSettlementSpot(built, 19)).toBeNull();
  });
});

describe('refuseRoadSpot', () => {
  it('accepts a free land side and refuses a missing or taken one', () => {
    const built = withRoads(makeLobby(), 0, [37]);
    expect(refuseRoadSpot(built, 38)).toBeNull();
    expect(refuseRoadSpot(built, 37)).toBe('spot-taken');
    expect(refuseRoadSpot(built, 72)).toBe('spot-not-legal');
  });

  it('refuses a side between two sea tiles', () => {
    const sea = makeLobby({ expansions: ['sea'] });
    const open = sea.board.edges.find((edge) =>
      edge.tiles.every((tile) => isSeaTile(requireTile(sea.board, tile))),
    );
    expect(refuseRoadSpot(sea, open?.id ?? -1)).toBe('spot-not-legal');
  });
});

describe('the road network', () => {
  it('reaches a corner one of the seat roads ends on', () => {
    const roads = withRoads(makeLobby(), 0, listPathEdges(makeLobby(), [29, 30]));
    expect([29, 30, 25].map((vertex) => isVertexOnNetwork(roads, 0, vertex))).toEqual([
      true,
      true,
      false,
    ]);
    expect(isVertexOnNetwork(roads, 1, 30)).toBe(false);
  });

  it('reaches a side from an own building or an own road end', () => {
    const lobby = makeLobby();
    const [fromBuilding = -1, fromRoad = -1, beyond = -1] = listPathEdges(lobby, [29, 30, 25, 15]);
    const built = withBuilding(lobby, 0, 29);
    expect(isEdgeOnNetwork(built, 0, fromBuilding)).toBe(true);
    expect(isEdgeOnNetwork(built, 1, fromBuilding)).toBe(false);
    const roads = withRoads(built, 0, [fromBuilding]);
    expect([isEdgeOnNetwork(roads, 0, fromRoad), isEdgeOnNetwork(roads, 0, beyond)]).toEqual([
      true,
      false,
    ]);
  });

  it('never extends from an opponent road', () => {
    const lobby = makeLobby();
    const [theirs = -1, next = -1] = listPathEdges(lobby, [29, 30, 25]);
    expect(isEdgeOnNetwork(withRoads(lobby, 1, [theirs]), 0, next)).toBe(false);
  });

  it('stops at an opponent building on the road end', () => {
    const lobby = makeLobby();
    const [own = -1, next = -1] = listPathEdges(lobby, [29, 30, 25]);
    const blocked = withBuilding(withRoads(lobby, 0, [own]), 1, 30);
    expect(isEdgeOnNetwork(blocked, 0, next)).toBe(false);
  });
});
