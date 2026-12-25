import type { Action } from '@domain/action.types';
import { describe, expect, it } from 'vitest';
import type { BoardAddress, BoardTarget } from '@site/lib/board/board-targets.core';
import { listBoardTargets } from '@site/lib/board/board-targets.core';
import { buildFixtureView } from './board-fixtures.core';
import { placeMarks, readEdgeReach, readTileTreatment } from './board-marks.core';
import { composeBoardScene } from './board-scene.core';

const view = buildFixtureView('base', 'midgame');
const { layout, figures } = composeBoardScene({
  view,
  seatColours: [],
  shownTypes: null,
  movingFrom: null,
});
const TAKEN_EDGE = view.roads[0]?.edge ?? -1;
const TAKEN_VERTEX = view.buildings[0]?.vertex ?? -1;
const FREE_EDGE =
  view.board.edges.find(({ id }) => view.roads.every((road) => road.edge !== id))?.id ?? -1;
const FREE_VERTEX =
  view.board.vertices.find(({ id }) => view.buildings.every((building) => building.vertex !== id))
    ?.id ?? -1;

const SWEEP: Action = { type: 'play-progress-card', card: { kind: 'blocker-sweep', tile: 4 } };
const MERCHANT: Action = { type: 'play-progress-card', card: { kind: 'place-merchant', tile: 5 } };
const ROBBER: Action = { type: 'move-blocker', blocker: 'blocker', tile: 3 };
const PIRATE: Action = { type: 'move-blocker', blocker: 'pirate', tile: 3 };

function mark(
  actions: readonly Action[],
  chosen: BoardAddress | null = null,
  awaited: Action | null = null,
) {
  const targets: readonly BoardTarget[] = listBoardTargets(actions, null, null);
  return placeMarks({ layout, figures, targets, chosen, awaited });
}

// @FollowsBlueprint test-pure-unit
describe('readTileTreatment', () => {
  it('lights the tiles the robber or the pirate may go to, and inlays brass in any other', () => {
    expect([ROBBER, PIRATE, SWEEP].map((action) => readTileTreatment([action]))).toEqual([
      'lamp',
      'lamp',
      'lamp',
    ]);
    expect(readTileTreatment([MERCHANT])).toBe('brass');
    expect(readTileTreatment([MERCHANT, ROBBER])).toBe('lamp');
    expect(readTileTreatment([])).toBe('brass');
    expect(readTileTreatment([{ type: 'end-turn' }])).toBe('brass');
  });
});

describe('readEdgeReach', () => {
  it('spreads the light past the figure on an occupied edge, and further on the chosen one', () => {
    expect([
      readEdgeReach(false, false),
      readEdgeReach(false, true),
      readEdgeReach(true, false),
      readEdgeReach(true, true),
    ]).toEqual(['open', 'occupied', 'chosen', 'chosen']);
  });
});

describe('placeMarks', () => {
  it('hints at every spot of a placement, whatever can be built there, and dims nothing', () => {
    const builds: readonly Action[] = [
      { type: 'place-road', edge: FREE_EDGE },
      { type: 'place-ship', edge: TAKEN_EDGE },
      { type: 'build-defender', vertex: FREE_VERTEX },
      { type: 'build-city-wall', vertex: TAKEN_VERTEX },
    ];
    const targets = listBoardTargets(builds, null, null);
    const request = { layout, figures, targets, chosen: null, awaited: null, areHints: true };
    expect(placeMarks(request)).toEqual({
      ...mark([]),
      hints: [
        [`edge:${FREE_EDGE}`, layout.edges.get(FREE_EDGE)?.middle],
        [`edge:${TAKEN_EDGE}`, layout.edges.get(TAKEN_EDGE)?.middle],
        [`vertex:${FREE_VERTEX}`, layout.vertices.get(FREE_VERTEX)],
        [`vertex:${TAKEN_VERTEX}`, layout.vertices.get(TAKEN_VERTEX)],
      ].map(([key, at], index) => ({ key, at, target: targets[index], isChosen: false })),
    });
  });

  it('draws no mark and dims nothing when nothing can be touched', () => {
    expect(mark([])).toEqual({
      tiles: [],
      edges: [],
      discs: [],
      rounds: [],
      hints: [],
      isDimmed: false,
      chosenKey: null,
    });
  });

  it('sets a plain round on an empty corner and a disc under the figure on a taken one', () => {
    const marks = mark([
      { type: 'place-settlement', vertex: FREE_VERTEX },
      { type: 'place-city', vertex: TAKEN_VERTEX },
    ]);
    expect(marks.rounds).toEqual([
      {
        key: `vertex:${FREE_VERTEX}`,
        target: expect.objectContaining({ role: 'spot' }),
        isChosen: false,
        at: layout.vertices.get(FREE_VERTEX),
      },
    ]);
    expect(marks.discs).toMatchObject([
      {
        key: `vertex:${TAKEN_VERTEX}`,
        at: layout.vertices.get(TAKEN_VERTEX),
        sprite: view.buildings[0]?.kind,
      },
    ]);
    expect(marks.isDimmed).toBe(false);
  });

  it('dims the board around the edges to pick, and tells a free edge from a taken one', () => {
    const marks = mark([
      { type: 'place-road', edge: FREE_EDGE },
      { type: 'play-progress-card', card: { kind: 'remove-road', edge: TAKEN_EDGE } },
    ]);
    expect(marks.edges.map(({ edge, reach }) => [edge.id, reach])).toEqual([
      [FREE_EDGE, 'open'],
      [TAKEN_EDGE, 'occupied'],
    ]);
    expect(marks.isDimmed).toBe(true);
  });

  it('reads an edge with a standing figure on it as taken', () => {
    const [road] = figures.roads;
    if (road === undefined) throw new Error('no road');
    const ship = { ...road, sprite: 'ship' as const, address: { kind: 'edge', edge: 1 } as const };
    const targets = listBoardTargets([{ type: 'place-road', edge: 1 }], null, null);
    const marks = placeMarks({
      layout,
      figures: { roads: [], standing: [ship], blockers: [] },
      targets,
      chosen: null,
      awaited: null,
    });
    expect(marks.edges.map((edge) => edge.reach)).toEqual(['occupied']);
  });

  it('dims the board for the robber, and leaves it lit for a card that aims at a tile', () => {
    expect(mark([ROBBER])).toMatchObject({
      tiles: [{ treatment: 'lamp', tile: layout.tiles[3] }],
      isDimmed: true,
    });
    expect(mark([MERCHANT])).toMatchObject({
      tiles: [{ treatment: 'brass', tile: layout.tiles[5] }],
      isDimmed: false,
    });
  });

  it('marks the chosen spot among the possible ones, and draws a chosen tile over its neighbours', () => {
    const actions: readonly Action[] = [ROBBER, { ...ROBBER, tile: 4 }, { ...ROBBER, tile: 5 }];
    const marks = mark(actions, { kind: 'tile', tile: 3 }, ROBBER);
    expect(marks.tiles.map(({ key, isChosen }) => [key, isChosen])).toEqual([
      ['tile:4', false],
      ['tile:5', false],
      ['tile:3', true],
    ]);
    expect(marks.chosenKey).toBe('tile:3');
  });

  it('marks a chosen spot once when it is still offered, and adds it when it is not', () => {
    const other: Action = { ...ROBBER, tile: 4 };
    const listTiles = (tile: number) =>
      mark([ROBBER, other], { kind: 'tile', tile }).tiles.map(({ target, isChosen }) => [
        target === null,
        isChosen,
      ]);
    expect(listTiles(3)).toEqual([
      [false, false],
      [false, true],
    ]);
    expect(listTiles(5)).toEqual([
      [false, false],
      [false, false],
      [true, true],
    ]);
  });

  it('keeps the mark of a spot no longer offered while its action waits, with nothing to press', () => {
    const road: Action = { type: 'place-road', edge: FREE_EDGE };
    expect(mark([], { kind: 'edge', edge: FREE_EDGE }, road)).toMatchObject({
      edges: [{ target: null, isChosen: true, reach: 'chosen' }],
      isDimmed: true,
    });
    expect(mark([], { kind: 'tile', tile: 3 }, ROBBER)).toMatchObject({
      tiles: [{ target: null, treatment: 'lamp' }],
    });
    expect(mark([], { kind: 'tile', tile: 3 })).toMatchObject({
      tiles: [{ target: null, treatment: 'brass' }],
    });
  });
});
