import type { SeatView } from '@domain/views/seat-view.types';
import type { PaintName } from '@site/styles/player-colours.utils';
import { describe, expect, it } from 'vitest';
import { averagePoints, HEX_RADIUS, listHexCorners } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { measureClash } from '@site/lib/board/board-shape.utils';
import { SEEN_DEPTH } from '@site/lib/board/board-tilt.utils';
import { outlineFigure, readRoadSprite } from '@site/lib/board/figure-atlas.core';
import { buildFixtureView } from './board-fixtures.core';
import {
  type FiguresRequest,
  isLiftedFigure,
  listAfloat,
  listFarToNear,
  listUpright,
  placeBlocker,
  placeFigures,
  placePirate,
} from './board-figures.core';
import { composeBoardScene } from './board-scene.core';

const PAINTS: readonly PaintName[] = ['red', 'blue', 'orange', 'white', 'pink', 'black'];

const CORNER_PIECES = [
  'settlement',
  'city',
  'walled-city',
  'active-defender',
  'idle-defender',
] as const;

function paintSeat(seat: number): PaintName {
  return PAINTS[seat] ?? 'red';
}

function place(view: SeatView, extra: Partial<FiguresRequest> = {}) {
  const { layout } = composeBoardScene({
    view,
    seatColours: [],
    shownTypes: null,
    movingFrom: null,
  });
  return {
    layout,
    ...placeFigures({ view, layout, colourOf: paintSeat, own: 0, plans: [], ...extra }),
  };
}

function isFarToNear(figures: readonly { readonly at: { readonly y: number } }[]): boolean {
  return figures.every(
    (figure, index) => index === 0 || (figures[index - 1]?.at.y ?? 0) <= figure.at.y,
  );
}

// @FollowsBlueprint test-pure-unit
describe('placeFigures', () => {
  it('lays each road along its edge and stands each building on its corner, in its colour', () => {
    const view = buildFixtureView('base', 'midgame');
    const { layout, roads, standing } = place(view);
    expect(roads).toHaveLength(view.roads.length);
    expect(standing).toHaveLength(view.buildings.length);
    const [road] = view.roads;
    const [building] = view.buildings;
    if (road === undefined || building === undefined) throw new Error('no figure');
    expect(roads.find((figure) => figure.key === `edge:${road.edge}`)).toMatchObject({
      address: { kind: 'edge', edge: road.edge },
      colour: paintSeat(road.seat),
      at: layout.edges.get(road.edge)?.middle,
      isPlanned: false,
    });
    expect(standing.find((figure) => figure.key === `vertex:${building.vertex}`)).toEqual({
      key: `vertex:${building.vertex}`,
      address: { kind: 'vertex', vertex: building.vertex },
      sprite: building.kind,
      colour: paintSeat(building.seat),
      at: layout.vertices.get(building.vertex),
      isPlanned: false,
    });
  });

  it('turns every road the way its edge goes', () => {
    const { layout, roads } = place(buildFixtureView('large', 'midgame'));
    for (const road of roads) {
      const edge = road.address.kind === 'edge' ? layout.edges.get(road.address.edge) : undefined;
      if (edge === undefined) throw new Error('no edge');
      const slope = (edge.end.y - edge.start.y) * (edge.end.x - edge.start.x);
      const isUpright = Math.abs(edge.end.x - edge.start.x) < 0.001;
      const expected = slope > 0 ? 'road-falling' : 'road-rising';
      expect(road.sprite).toBe(isUpright ? 'road-upright' : expected);
    }
  });

  it('draws far figures before near ones, so a near figure covers a far one', () => {
    const base = buildFixtureView('large-sea', 'midgame');
    const figures = place({
      ...base,
      roads: base.roads.toReversed(),
      buildings: base.buildings.toReversed(),
    });
    const upright = listUpright(figures);
    expect(isFarToNear(figures.roads)).toBe(true);
    expect(isFarToNear(upright)).toBe(true);
    expect(upright).toHaveLength(figures.standing.length + figures.blockers.length);
    expect(figures.standing.filter((figure) => figure.sprite === 'ship')).toHaveLength(
      base.sea?.ships.length ?? 0,
    );
  });

  it('puts a wall around a walled city only, and a base under an active defender only', () => {
    const view = buildFixtureView('cities', 'midgame');
    if (view.cities === null) throw new Error('no cities');
    const [walled, ...others] = view.buildings;
    const [active, idle] = [100, 101].map((vertex, index) => ({
      vertex: view.board.vertices.length - 1 - (vertex - 100),
      seat: 1,
      level: 'basic' as const,
      isActive: index === 0,
      hasActedThisTurn: false,
    }));
    if (walled === undefined || active === undefined || idle === undefined) throw new Error('no');
    const { standing } = place({
      ...view,
      cities: { ...view.cities, cityWalls: [walled.vertex], defenders: [active, idle] },
    });
    const spriteOf = (vertex: number) =>
      standing.find((figure) => figure.key === `vertex:${vertex}`)?.sprite;
    expect(spriteOf(walled.vertex)).toBe('walled-city');
    expect(others.map((building) => spriteOf(building.vertex))).toEqual(
      others.map((building) => building.kind),
    );
    expect([spriteOf(active.vertex), spriteOf(idle.vertex)]).toEqual([
      'active-defender',
      'idle-defender',
    ]);
  });

  it('stands the planned builds among the built ones in the own colour, and none without a seat', () => {
    const view = buildFixtureView('base', 'midgame');
    const plans = [
      { kind: 'road', edge: 2 },
      { kind: 'settlement', vertex: 3 },
      { kind: 'city', vertex: 4 },
    ] as const;
    const planned = place(view, { plans, own: 4 });
    const ghosts = [...planned.roads, ...planned.standing].filter((figure) => figure.isPlanned);
    const drawn = ghosts.map((figure) => [figure.key, figure.sprite, figure.colour]);
    expect(drawn).toHaveLength(plans.length);
    expect(drawn).toEqual(
      expect.arrayContaining([
        ['plan-edge:2', expect.stringMatching(/^road-/), 'pink'],
        ['plan-vertex:3', 'settlement', 'pink'],
        ['plan-vertex:4', 'city', 'pink'],
      ]),
    );
    expect(isFarToNear(listUpright(planned))).toBe(true);
    const watched = place(view, { plans, own: null });
    expect([...watched.roads, ...watched.standing].some((figure) => figure.isPlanned)).toBe(false);
  });
});

describe('placeBlocker', () => {
  const tile = {
    id: 7,
    centre: { x: 1, y: 1 },
    look: 'ore',
    numberToken: 8,
    isLand: true,
  } as const;

  it('stands in the middle of its tile, on the number token when there is one', () => {
    for (const numberToken of [8, null] as const) {
      const { x, y } = placeBlocker({ ...tile, numberToken });
      expect(x).toBe(tile.centre.x);
      expect(Math.abs(y - tile.centre.y)).toBeLessThan(HEX_RADIUS * MARK.token.radius * 0.2);
    }
  });

  it('covers no piece on a corner or an edge of its tile, and none covers it', () => {
    const robber = outlineFigure('blocker', placeBlocker(tile));
    const corners = listHexCorners(tile.centre, HEX_RADIUS);
    const edges = corners.map((start, index) => {
      const end = corners[(index + 1) % corners.length] ?? start;
      const degrees = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI;
      return { middle: averagePoints([start, end]), sprite: readRoadSprite(degrees) };
    });
    const pieces = [
      ...CORNER_PIECES.flatMap((sprite) => corners.map((corner) => outlineFigure(sprite, corner))),
      ...edges.map(({ sprite, middle }) => outlineFigure(sprite, middle)),
    ];
    expect(pieces).toHaveLength(36);
    expect(pieces.map((outline) => measureClash(robber, outline))).toEqual(pieces.map(() => 0));
  });

  it('stands the pirate off the coast of a port, high in its hex or low when the coast lies below, and in the middle of any other', () => {
    const { layout } = place(buildFixtureView('large-sea', 'midgame'));
    const { across, above, below } = MARK.pirateBesidePort;
    const shifts = layout.ports.map((port) => {
      const tile = layout.tiles[port.tile];
      if (tile === undefined) throw new Error('no port tile');
      const stand = placePirate(tile, layout.ports);
      const isCoastBelow = port.outward.y < -0.1;
      expect(stand.x).toBeCloseTo(tile.centre.x + HEX_RADIUS * across);
      expect(stand.y).toBeCloseTo(
        tile.centre.y + HEX_RADIUS * SEEN_DEPTH * (isCoastBelow ? below : -above),
      );
      return isCoastBelow;
    });
    expect(new Set(shifts)).toEqual(new Set([true, false]));
    expect(layout.ports.some(({ outward }) => Math.abs(outward.y) < 0.1)).toBe(true);
    const portTiles = new Set(layout.ports.map((port) => port.tile));
    const open = layout.tiles.find((tile) => tile.look === 'sea' && !portTiles.has(tile.id));
    if (open === undefined) throw new Error('no open sea');
    expect(placePirate(open, layout.ports)).toEqual(open.centre);
    const [port] = layout.ports;
    const tile = layout.tiles[port?.tile ?? 0];
    if (port === undefined || tile === undefined) throw new Error('no port');
    const level = { ...port, outward: { ...port.outward, y: -1e-9 } };
    expect(placePirate(tile, [level]).y).toBeLessThan(tile.centre.y);
  });

  it('gives the blocker and the pirate no colour, on the tiles the view names', () => {
    const view = buildFixtureView('large-sea', 'midgame');
    if (view.sea === null) throw new Error('no sea');
    const pirate = view.board.tiles.findIndex(
      ({ face }) => face.kind === 'revealed' && face.terrain === 'sea',
    );
    const { blockers, layout } = place({ ...view, sea: { ...view.sea, pirate } });
    expect(blockers).toHaveLength(2);
    expect(blockers.find((figure) => figure.key === 'pirate')).toEqual({
      key: 'pirate',
      sprite: 'pirate',
      address: { kind: 'tile', tile: pirate },
      colour: null,
      at: layout.tiles[pirate]?.centre,
      isPlanned: false,
    });
    expect(blockers.find((figure) => figure.key === 'blocker')).toMatchObject({
      sprite: 'blocker',
      address: { kind: 'tile', tile: view.blocker },
      isPlanned: false,
    });
    const docked = place({ ...view, sea: { ...view.sea, pirate: null } });
    expect(docked.blockers.map((figure) => figure.sprite)).toEqual(['blocker']);
  });
});

describe('listFarToNear', () => {
  it('stands the ship of each port among the pieces, the nearest to the eye last', () => {
    const { layout, ...figures } = place(buildFixtureView('base', 'midgame'));
    const ports = layout.ports.map((port) => ({ ...port, ship: port.sea, scale: 1 }));
    const upright = listUpright(figures);
    const drawn = listFarToNear(upright, ports);
    expect(isFarToNear(drawn)).toBe(true);
    const drawnPorts = drawn.flatMap((one) => (one.kind === 'port' ? [one.port] : []));
    const drawnFigures = drawn.flatMap((one) => (one.kind === 'figure' ? [one.figure] : []));
    expect(new Set(drawnPorts)).toEqual(new Set(ports));
    expect(drawnFigures).toEqual(upright);
  });
});

describe('listAfloat and isLiftedFigure', () => {
  const placed = place(buildFixtureView('large-sea', 'midgame'));

  it('lists the ships and the pirate, and nothing that stands on land', () => {
    const view = buildFixtureView('large-sea', 'midgame');
    if (view.sea === null) throw new Error('no sea');
    const sprites = listAfloat(place({ ...view, sea: { ...view.sea, pirate: 0 } })).map(
      (figure) => figure.sprite,
    );
    expect(sprites.filter((sprite) => sprite === 'pirate')).toHaveLength(1);
    expect(sprites.filter((sprite) => sprite === 'ship')).toHaveLength(view.sea.ships.length);
    expect(new Set(sprites)).toEqual(new Set(['pirate', 'ship']));
  });

  it('lifts the chosen road or ship, and never a building, which stands on its disc', () => {
    const [road, other] = placed.roads;
    const building = placed.standing.find((figure) => figure.address.kind === 'vertex');
    if (road === undefined || other === undefined || building === undefined) throw new Error('no');
    expect(isLiftedFigure(road, road.key)).toBe(true);
    expect(isLiftedFigure(other, road.key)).toBe(false);
    expect(isLiftedFigure(road, null)).toBe(false);
    expect(isLiftedFigure(building, building.key)).toBe(false);
  });
});
