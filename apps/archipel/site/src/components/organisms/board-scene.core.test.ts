import type { SeatView } from '@domain/views/seat-view.types';
import { describe, expect, it } from 'vitest';
import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import type { BoardAddress } from '@site/lib/board/board-targets.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { buildFixtureView } from './board-fixtures.core';
import { boxBuilding, boxRoad, boxShip } from '@site/lib/board/figure-box.utils';
import { composeBoardScene } from './board-scene.core';

function isPlanned(figure: { readonly isPlanned: boolean }): boolean {
  return figure.isPlanned;
}

function compose(view: SeatView, movingFrom: BoardAddress | null = null) {
  return composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom });
}

// @FollowsBlueprint test-pure-unit
describe('composeBoardScene', () => {
  it('offers one round per legal settlement corner, and paints every building by its seat', () => {
    const view = buildFixtureView('base', 'setup');
    const scene = compose(view);
    expect(scene.marks.rounds).toHaveLength(view.legalActions.length);
    expect(scene.tappable).toHaveLength(view.legalActions.length);
    expect(scene.tappable[0]).toEqual({
      target: scene.marks.rounds[0]?.target,
      at: scene.marks.rounds[0]?.at,
    });
    const painted = new Map(scene.figures.standing.map((figure) => [figure.key, figure.colour]));
    expect(view.buildings.map(({ vertex }) => painted.get(`vertex:${vertex}`))).toEqual([
      'red',
      'blue',
      'orange',
    ]);
    expect(scene.seaTiles).toEqual([]);
    expect(scene.figures.blockers.map((figure) => figure.sprite)).toEqual(['blocker']);
    expect(scene.marks.chosenKey).toBeNull();
  });

  it('lists the roads, the land and the blocker in the middle of a game', () => {
    const view = buildFixtureView('base', 'midgame');
    const scene = compose(view);
    expect(scene.figures.roads).toHaveLength(view.roads.length);
    expect(scene.figures.blockers).toHaveLength(1);
    expect(scene.paintedTiles.every(({ tile }) => tile.isLand)).toBe(true);
    expect(scene.layout.landCentres).toEqual(scene.paintedTiles.map(({ tile }) => tile.centre));
    expect(scene.hiddenTiles).toEqual([]);
  });

  it('draws the planned builds of the own seat, and none for a spectator', () => {
    const view = buildFixtureView('base', 'midgame');
    const request = {
      seatColours: ['red', 'blue', 'orange', 'white'],
      shownTypes: null,
      movingFrom: null,
      plans: [{ kind: 'road', edge: 2 }],
    } as const;
    const own = view.viewer.kind === 'seat' ? view.viewer.seat : 0;
    const drawn = composeBoardScene({ view, ...request }).figures.roads.filter(isPlanned);
    expect(drawn.map((road) => road.colour)).toEqual([request.seatColours[own]]);
    const watched = composeBoardScene({
      view: { ...view, viewer: { kind: 'spectator' } },
      ...request,
    });
    expect(watched.figures.roads.filter(isPlanned)).toEqual([]);
    expect(compose(view).figures.roads.filter(isPlanned)).toEqual([]);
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
    expect(scene.figures.standing.filter((figure) => figure.sprite === 'ship')).toHaveLength(
      view.sea?.ships.length ?? 0,
    );
    expect(scene.figures.blockers.find((figure) => figure.sprite === 'pirate')?.at).toEqual(
      scene.layout.tiles.find((tile) => tile.id === pirate?.id)?.centre,
    );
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

  it('gives every ship, road and building to the layout, so no port tag hides under one', () => {
    const view = buildFixtureView('large-sea', 'midgame');
    const { edges, vertices, figureBoxes } = compose(view).layout;
    const ends = (id: number) => {
      const edge = edges.get(id);
      if (edge === undefined) throw new Error('no edge');
      return edge;
    };
    const expected = [
      ...(view.sea?.ships ?? []).map((ship) => boxShip(ends(ship.edge))),
      ...view.roads.map((road) => boxRoad(ends(road.edge))),
      ...view.buildings.map(({ vertex }) => boxBuilding(vertices.get(vertex) ?? { x: 0, y: 0 })),
    ];
    expect(figureBoxes).toHaveLength(expected.length);
    expect(figureBoxes).toEqual(expect.arrayContaining(expected));
  });

  it('shows the destinations of a move, and the figure that moves as chosen', () => {
    const view = buildFixtureView('base', 'setup');
    const scene = compose(
      {
        ...view,
        legalActions: [
          { type: 'move-defender', from: 1, to: 2 },
          { type: 'place-road', edge: 4 },
        ],
      },
      { kind: 'vertex', vertex: 1 },
    );
    expect(scene.marks.chosenKey).toBe('vertex:1');
    const corners = [...scene.marks.discs, ...scene.marks.rounds];
    expect(corners.map((mark) => [mark.key, mark.isChosen])).toEqual([
      ['vertex:1', true],
      ['vertex:2', false],
    ]);
    expect(scene.marks.edges).toEqual([]);
  });

  it('marks the spot whose choice is open, or the one whose action waits', () => {
    const view = buildFixtureView('base', 'setup');
    const request = { view, seatColours: [], shownTypes: null, movingFrom: null };
    const [first] = compose(view).tappable;
    if (first === undefined) throw new Error('no target');
    const { address } = first.target;
    const key = address.kind === 'vertex' ? `vertex:${address.vertex}` : '';
    expect(composeBoardScene({ ...request, choice: first.target }).marks.chosenKey).toBe(key);
    const awaited = { type: 'place-road', edge: 4 } as const;
    expect(composeBoardScene({ ...request, awaited }).marks.chosenKey).toBe('edge:4');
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
