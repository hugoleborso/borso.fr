import type { SeatView } from '@domain/views/seat-view.types';
import { describe, expect, it } from 'vitest';
import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { paintPlayerColour, selectSeatColour } from '@site/styles/player-colours.utils';
import { buildFixtureView } from './board-fixtures.core';
import { composeBoardScene, locateAddress, locateSpot, placeBlocker } from './board-scene.core';

function compose(view: SeatView, movingFrom: Parameters<typeof locateAddress>[1] | null = null) {
  return composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom });
}

// @FollowsBlueprint test-pure-unit
describe('locateSpot', () => {
  it('finds a refused corner or edge on the board, and nothing for no spot or an unknown one', () => {
    const { layout } = compose(buildFixtureView('base', 'midgame'));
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

describe('composeBoardScene with planned builds', () => {
  it('places the own planned roads and buildings in the own paint, and none without a seat', () => {
    const view = buildFixtureView('base', 'midgame');
    const colours = ['red', 'blue', 'orange', 'white'] as const;
    const scene = composeBoardScene({
      view,
      seatColours: colours,
      shownTypes: null,
      movingFrom: null,
      plans: [
        { kind: 'road', edge: 2 },
        { kind: 'settlement', vertex: 3 },
        { kind: 'city', vertex: 4 },
      ],
    });
    const own = view.viewer.kind === 'seat' ? view.viewer.seat : 0;
    const paint = paintPlayerColour(selectSeatColour(colours, own));
    expect(scene.plannedRoads).toEqual([{ key: 'plan-2', edge: scene.layout.edges.get(2), paint }]);
    expect(scene.plannedBuildings).toEqual([
      {
        key: 'plan-settlement-3',
        kind: 'settlement',
        at: scene.layout.vertices.get(3),
        paint,
        hasWall: false,
      },
      { key: 'plan-city-4', kind: 'city', at: scene.layout.vertices.get(4), paint, hasWall: false },
    ]);
    const watched = composeBoardScene({
      view: { ...view, viewer: { kind: 'spectator' } },
      seatColours: colours,
      shownTypes: null,
      movingFrom: null,
      plans: [{ kind: 'road', edge: 2 }],
    });
    expect(watched.plannedRoads).toEqual([]);
    expect(watched.plannedBuildings).toEqual([]);
    expect(compose(view).plannedRoads).toEqual([]);
  });
});

describe('placeBlocker', () => {
  const centre = { x: 1, y: 1 };

  it('lifts the blocker above the number token so both stay readable', () => {
    const placed = placeBlocker({
      id: 0,
      centre,
      look: 'ore',
      numberToken: 8,
      isLand: true,
    });
    expect(placed.at.y).toBeLessThan(centre.y);
    expect(placed.size).toBeLessThan(HEX_RADIUS);
  });

  it('centres the blocker on a tile with no token', () => {
    const placed = placeBlocker({ id: 0, centre, look: 'desert', numberToken: null, isLand: true });
    expect(placed.at).toEqual(centre);
  });
});

describe('composeBoardScene', () => {
  it('splits the settlement spots into harvest hints and paints every building by its seat', () => {
    const view = buildFixtureView('base', 'setup');
    const scene = compose(view);
    expect(scene.targets.hints.length).toBe(view.harvestHints.length);
    const [hint] = view.harvestHints;
    expect(scene.targets.hints[0]).toEqual({
      key: `vertex:${hint?.vertex}`,
      target: scene.tappable[0]?.target,
      at: scene.layout.vertices.get(hint?.vertex ?? -1),
      hint,
    });
    expect(scene.buildings.map((building) => building.key)).toEqual(
      view.buildings.map((building) => `${building.vertex}`),
    );
    expect(scene.targets.vertexTargets).toEqual([]);
    expect(scene.tappable).toHaveLength(view.harvestHints.length);
    expect(scene.buildings.map((building) => building.paint.fill)).toEqual([
      'var(--color-player-red)',
      'var(--color-player-blue)',
      'var(--color-player-orange)',
    ]);
    expect(scene.seaTiles).toEqual([]);
    expect(scene.pirate).toBeNull();
    expect(scene.movingFrom).toBeNull();
  });

  it('lists roads, edge targets and the blocker in the middle of a game', () => {
    const view = buildFixtureView('base', 'midgame');
    const scene = compose(view);
    expect(scene.roads.map((road) => road.key)).toEqual(view.roads.map((road) => `${road.edge}`));
    expect(scene.blocker).not.toBeNull();
    expect(scene.paintedTiles.every(({ tile }) => tile.isLand)).toBe(true);
    expect(scene.layout.landCentres).toEqual(scene.paintedTiles.map(({ tile }) => tile.centre));
    expect(scene.hiddenTiles).toEqual([]);
    expect(scene.targets.vertexTargets).toEqual([]);
  });

  it('draws the sea, the ships and the pirate on a sea board', () => {
    const view = buildFixtureView('large-sea', 'midgame');
    const pirate = view.board.tiles.find(
      (tile) => tile.face.kind === 'revealed' && tile.face.terrain === 'sea',
    );
    const scene = compose({
      ...view,
      sea: view.sea === null ? null : { ...view.sea, pirate: pirate?.id ?? null },
    });
    expect(scene.drawsSea).toBe(true);
    expect(scene.seaTiles.length).toBeGreaterThan(0);
    expect(scene.seaTiles).toEqual(scene.layout.tiles.filter((tile) => !tile.isLand));
    expect(scene.hiddenTiles.length).toBeGreaterThan(0);
    expect(scene.ships).toHaveLength(view.sea?.ships.length ?? 0);
    expect(scene.pirate).not.toBeNull();
  });

  it('stands the merchant on its tile in the colour of its holder, clear of the token and the robber', () => {
    const view = buildFixtureView('cities', 'midgame');
    if (view.cities === null) throw new RangeError('The cities fixture has cities');
    const tile = view.blocker;
    const scene = composeBoardScene({
      view: { ...view, cities: { ...view.cities, merchant: { tile, seat: 1 } } },
      seatColours: ['red', 'blue'],
      shownTypes: null,
      movingFrom: null,
    });
    const centre = scene.layout.tiles[tile]?.centre ?? { x: 0, y: 0 };
    expect(scene.merchant).toEqual({
      at: { x: centre.x - HEX_RADIUS * MARK.merchant.shift, y: centre.y },
      paint: paintPlayerColour('blue'),
    });
    const reach = MARK.merchant.coin + MARK.merchant.stroke / 2;
    expect(MARK.merchant.shift - reach).toBeGreaterThanOrEqual(MARK.token.radius - 0.01);
    expect(compose(view).merchant).toBeNull();
    expect(compose(buildFixtureView('base', 'midgame')).merchant).toBeNull();
  });

  it('draws defenders and walls on a cities board', () => {
    const view = buildFixtureView('cities', 'midgame');
    const [city] = view.buildings;
    const walled = {
      ...view,
      cities: view.cities === null ? null : { ...view.cities, cityWalls: [city?.vertex ?? 0] },
    };
    const scene = compose(walled);
    const [defender] = view.cities?.defenders ?? [];
    expect(scene.defenders).toHaveLength(view.cities?.defenders.length ?? 0);
    expect(scene.defenders[0]).toEqual({
      key: `${defender?.vertex}`,
      at: scene.layout.vertices.get(defender?.vertex ?? -1),
      paint: paintPlayerColour(selectSeatColour([], defender?.seat ?? 0)),
      isActive: defender?.isActive,
    });
    expect(scene.buildings.filter((building) => building.hasWall)).toHaveLength(1);
  });

  it('shows the destinations of a move from the corner it started on', () => {
    const view = buildFixtureView('base', 'setup');
    const scene = compose(
      {
        ...view,
        harvestHints: [],
        legalActions: [
          { type: 'move-defender', from: 1, to: 2 },
          { type: 'move-blocker', blocker: 'blocker', tile: 3 },
          { type: 'place-road', edge: 4 },
        ],
      },
      { kind: 'vertex', vertex: 1 },
    );
    expect(scene.movingFrom).toEqual(scene.layout.vertices.get(1));
    expect(scene.targets.vertexTargets.map((target) => target.key)).toEqual(['vertex:2']);
    const idle = compose({
      ...view,
      harvestHints: [],
      legalActions: [
        { type: 'move-blocker', blocker: 'blocker', tile: 3 },
        { type: 'place-road', edge: 4 },
      ],
    });
    expect(idle.targets.tileTargets.map((target) => target.key)).toEqual(['tile:3']);
    expect(idle.targets.edgeTargets.map((target) => target.edge.id)).toEqual([4]);
    expect(idle.targets.tileTargets[0]?.at).toEqual(idle.layout.tiles[3]?.centre);
    expect(idle.targets.edgeTargets[0]?.at).toEqual(idle.layout.edges.get(4)?.middle);
    expect(locateAddress(idle.layout, { kind: 'edge', edge: 4 })).toEqual(
      idle.layout.edges.get(4)?.middle,
    );
  });

  it('refuses a place the board does not have', () => {
    const view = buildFixtureView('base', 'setup');
    expect(() => compose({ ...view, blocker: 999 })).toThrow(
      new RangeError('No tile 999 on this board'),
    );
    expect(() => compose({ ...view, roads: [{ edge: 999, seat: 0 }] })).toThrow(
      new RangeError('Nothing laid out at 999'),
    );
  });
});
