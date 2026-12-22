import type { Action } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { buildFixtureView } from '@site/components/organisms/board-fixtures.core';
import { describe, expect, it } from 'vitest';
import {
  canPlanBuild,
  isPlanChoice,
  isPlanningTime,
  listPlanActions,
  listStandingPlans,
  selectPlanChoice,
  showPlanTargets,
  type PlannedBuild,
  togglePlan,
} from './planned-builds.core';

const MIDGAME = buildFixtureView('base', 'midgame');
const ACTIVE = MIDGAME.turn?.seat ?? 0;
const WAITING: SeatIndex = ACTIVE === 0 ? 1 : 0;

function viewAs(seat: SeatIndex, change: Partial<SeatView> = {}): SeatView {
  return { ...MIDGAME, viewer: { kind: 'seat', seat }, ...change };
}

const OFF_TURN = viewAs(WAITING);
const FREE_EDGE =
  OFF_TURN.board.edges.find((edge) => !OFF_TURN.roads.some((road) => road.edge === edge.id))?.id ??
  0;

function listEnds(view: SeatView, edge: number): readonly number[] {
  return view.board.edges[edge]?.vertices ?? [];
}

function collectOwnEnds(view: SeatView, seat: SeatIndex): Set<number> {
  return new Set([
    ...view.buildings
      .filter((building) => building.seat === seat)
      .map((building) => building.vertex),
    ...view.roads.filter((road) => road.seat === seat).flatMap((road) => listEnds(view, road.edge)),
  ]);
}

function readSpots(actions: readonly Action[]): number[] {
  return actions.map((action) => {
    if ('edge' in action) return action.edge;
    if ('vertex' in action) return action.vertex;
    throw new RangeError('A plan action names a spot');
  });
}

function getFreeVertex(view: SeatView): number {
  const settlements = readSpots(listPlanActions(view, [], 'settlement'));
  const first = settlements[0];
  if (first === undefined) throw new RangeError('The fixture seat has no free corner');
  return first;
}

describe('isPlanChoice', () => {
  it('plans roads, settlements and cities, and nothing bought or sailed', () => {
    expect(isPlanChoice('road')).toBe(true);
    expect(isPlanChoice('settlement')).toBe(true);
    expect(isPlanChoice('city')).toBe(true);
    expect(isPlanChoice('development-card')).toBe(false);
    expect(isPlanChoice('ship')).toBe(false);
  });
});

describe('isPlanningTime', () => {
  it('is the time of a classic turn played by another seat', () => {
    expect(MIDGAME.phase).toBe('main');
    expect(isPlanningTime(OFF_TURN)).toBe(true);
    expect(isPlanningTime(viewAs(WAITING, { phase: 'roll' }))).toBe(true);
  });

  it('stops while the seat itself owes a decision, and goes on while another seat owes one', () => {
    const owed = (seat: number) =>
      viewAs(WAITING, { pending: [{ kind: 'choose-aqueduct-resource', seat }] });
    expect(isPlanningTime(owed(WAITING))).toBe(false);
    expect(isPlanningTime(owed(ACTIVE))).toBe(true);
  });

  it('is never the own turn, the own build window, a rush, the setup or a spectator', () => {
    const turn = MIDGAME.turn;
    if (turn === null) throw new RangeError('The midgame fixture has a turn');
    expect(isPlanningTime(viewAs(ACTIVE))).toBe(false);
    expect(
      isPlanningTime(
        viewAs(WAITING, { turn: { ...turn, buildWindow: { seat: WAITING, remaining: [] } } }),
      ),
    ).toBe(false);
    expect(
      isPlanningTime(
        viewAs(WAITING, { turn: { ...turn, buildWindow: { seat: ACTIVE, remaining: [] } } }),
      ),
    ).toBe(true);
    expect(
      isPlanningTime(
        viewAs(WAITING, {
          rush: {
            interval: 1,
            clock: { kind: 'running', nextRollAt: '2026-12-21T10:00:00.000Z' },
            votedDone: [],
            nextBlockerMover: 0,
          },
        }),
      ),
    ).toBe(false);
    expect(isPlanningTime(viewAs(WAITING, { phase: 'finished' }))).toBe(false);
    expect(isPlanningTime(viewAs(WAITING, { turn: null }))).toBe(false);
    expect(isPlanningTime({ ...MIDGAME, viewer: { kind: 'spectator' } })).toBe(false);
  });
});

describe('listPlanActions', () => {
  it('offers the free land edges that touch the seat network', () => {
    const roads = listPlanActions(OFF_TURN, [], 'road');
    const ends = collectOwnEnds(OFF_TURN, WAITING);
    const taken = new Set(OFF_TURN.roads.map((road) => road.edge));
    expect(roads.length).toBeGreaterThan(0);
    expect(roads.every((action) => action.type === 'place-road')).toBe(true);
    for (const edge of readSpots(roads)) {
      expect(taken.has(edge)).toBe(false);
      expect(listEnds(OFF_TURN, edge).some((end) => ends.has(end))).toBe(true);
    }
  });

  it('stops at a rival defender as the rules do, and never at an own one', () => {
    const fixture = buildFixtureView('cities', 'midgame').cities;
    if (fixture === null) throw new RangeError('The cities fixture has the expansion');
    const built = new Set(OFF_TURN.buildings.map((building) => building.vertex));
    const ends = [...collectOwnEnds(OFF_TURN, WAITING)].filter((end) => !built.has(end));
    const guardAs = (seat: SeatIndex): SeatView => ({
      ...OFF_TURN,
      cities: {
        ...fixture,
        defenders: ends.map((vertex) => ({
          vertex,
          seat,
          level: 'basic',
          isActive: false,
          hasActedThisTurn: false,
        })),
      },
    });
    const own = new Set(
      OFF_TURN.buildings.filter(({ seat }) => seat === WAITING).map(({ vertex }) => vertex),
    );
    const open = readSpots(listPlanActions(OFF_TURN, [], 'road'));
    const beside = open.filter((edge) => listEnds(OFF_TURN, edge).some((end) => own.has(end)));
    expect(beside.length).toBeLessThan(open.length);
    expect(readSpots(listPlanActions(guardAs(ACTIVE), [], 'road'))).toEqual(beside);
    expect(readSpots(listPlanActions(guardAs(WAITING), [], 'road'))).toEqual(open);
  });

  it('grows the network with each planned road and keeps the planned road to take it back', () => {
    const [first] = readSpots(listPlanActions(OFF_TURN, [], 'road'));
    if (first === undefined) throw new RangeError('The seat can plan a road');
    const plans: PlannedBuild[] = [{ kind: 'road', edge: first }];
    const next = readSpots(listPlanActions(OFF_TURN, plans, 'road'));
    expect(next).toContain(first);
    const farEnds = new Set(listEnds(OFF_TURN, first));
    const ends = collectOwnEnds(OFF_TURN, WAITING);
    expect(
      next.some(
        (edge) =>
          edge !== first &&
          listEnds(OFF_TURN, edge).some((end) => farEnds.has(end)) &&
          !listEnds(OFF_TURN, edge).some((end) => ends.has(end)),
      ),
    ).toBe(true);
  });

  it('offers free corners on the network away from every building, planned ones included', () => {
    const offered = listPlanActions(OFF_TURN, [], 'settlement');
    expect(offered.every((action) => action.type === 'place-settlement')).toBe(true);
    const settlements = readSpots(offered);
    const busy = new Set(OFF_TURN.buildings.map((building) => building.vertex));
    const ends = collectOwnEnds(OFF_TURN, WAITING);
    for (const vertex of settlements) {
      const corner = OFF_TURN.board.vertices[vertex];
      expect(busy.has(vertex)).toBe(false);
      expect(corner?.neighbours.some((neighbour) => busy.has(neighbour))).toBe(false);
      expect(ends.has(vertex)).toBe(true);
    }
    const planned = getFreeVertex(OFF_TURN);
    const withPlan = readSpots(
      listPlanActions(OFF_TURN, [{ kind: 'settlement', vertex: planned }], 'settlement'),
    );
    expect(withPlan).toContain(planned);
    const neighbours = OFF_TURN.board.vertices[planned]?.neighbours ?? [];
    expect(withPlan.some((vertex) => neighbours.includes(vertex))).toBe(false);
  });

  it('offers a corner a planned road reaches', () => {
    const roads = readSpots(listPlanActions(OFF_TURN, [], 'road'));
    const before = new Set(readSpots(listPlanActions(OFF_TURN, [], 'settlement')));
    const reached = roads.some((edge) =>
      readSpots(listPlanActions(OFF_TURN, [{ kind: 'road', edge }], 'settlement')).some(
        (vertex) => !before.has(vertex),
      ),
    );
    expect(reached).toBe(true);
  });

  it('offers a city on each own settlement only', () => {
    const cities = listPlanActions(OFF_TURN, [], 'city');
    const firstOwn = OFF_TURN.buildings.find((building) => building.seat === WAITING);
    if (firstOwn === undefined) throw new RangeError('The seat has a building');
    const cityPlan: PlannedBuild[] = [{ kind: 'city', vertex: firstOwn.vertex }];
    expect(listPlanActions(OFF_TURN, cityPlan, 'city')).toEqual(cities);
    expect(listPlanActions(OFF_TURN, cityPlan, 'road')).toEqual(
      listPlanActions(OFF_TURN, [], 'road'),
    );
    const own = OFF_TURN.buildings
      .filter((building) => building.seat === WAITING && building.kind === 'settlement')
      .map((building) => building.vertex);
    expect(cities).toEqual(own.map((vertex) => ({ type: 'place-city', vertex })));
    expect(cities.length).toBeGreaterThan(0);
  });

  it('offers a spectator nothing', () => {
    const spectator: SeatView = { ...MIDGAME, viewer: { kind: 'spectator' } };
    expect(listPlanActions(spectator, [{ kind: 'road', edge: 0 }], 'road')).toEqual([]);
  });
});

describe('listStandingPlans', () => {
  it('drops a plan once a piece stands on its spot, and keeps the others', () => {
    const road = OFF_TURN.roads[0];
    const settlement = OFF_TURN.buildings.find(
      (building) => building.seat === WAITING && building.kind === 'settlement',
    );
    const other = OFF_TURN.buildings.find((building) => building.seat !== WAITING);
    if (road === undefined || settlement === undefined || other === undefined) {
      throw new RangeError('The midgame fixture has roads and settlements');
    }
    const free = getFreeVertex(OFF_TURN);
    const [freeEdge] = readSpots(listPlanActions(OFF_TURN, [], 'road'));
    if (freeEdge === undefined) throw new RangeError('The seat can plan a road');
    const plans: PlannedBuild[] = [
      { kind: 'road', edge: road.edge },
      { kind: 'road', edge: freeEdge },
      { kind: 'settlement', vertex: settlement.vertex },
      { kind: 'settlement', vertex: free },
      { kind: 'city', vertex: settlement.vertex },
      { kind: 'city', vertex: other.vertex },
      { kind: 'city', vertex: free },
    ];
    expect(listStandingPlans(OFF_TURN, plans)).toEqual([
      { kind: 'road', edge: freeEdge },
      { kind: 'settlement', vertex: free },
      { kind: 'city', vertex: settlement.vertex },
    ]);
  });

  it('neither offers nor keeps a settlement plan where a defender stands', () => {
    const cities = buildFixtureView('cities', 'midgame');
    const view: SeatView = { ...OFF_TURN, cities: cities.cities };
    if (view.cities === null) throw new RangeError('The cities fixture has the expansion');
    const vertex = getFreeVertex(OFF_TURN);
    const guarded: SeatView = {
      ...view,
      cities: {
        ...view.cities,
        defenders: [
          { vertex, seat: ACTIVE, level: 'basic', isActive: false, hasActedThisTurn: false },
        ],
      },
    };
    expect(readSpots(listPlanActions(guarded, [], 'settlement'))).not.toContain(vertex);
    expect(listStandingPlans(guarded, [{ kind: 'settlement', vertex }])).toEqual([]);
  });

  it('drops a planned city once the city stands, and a road plan once a ship sails there', () => {
    const settlement = OFF_TURN.buildings.find(
      (building) => building.seat === WAITING && building.kind === 'settlement',
    );
    if (settlement === undefined) throw new RangeError('The seat has a settlement');
    const built: SeatView = {
      ...OFF_TURN,
      buildings: OFF_TURN.buildings.map((building) =>
        building === settlement ? { ...building, kind: 'city' } : building,
      ),
      sea: { ships: [{ edge: FREE_EDGE, seat: ACTIVE }], pirate: null, islandBonuses: [] },
    };
    expect(
      listStandingPlans(built, [
        { kind: 'city', vertex: settlement.vertex },
        { kind: 'road', edge: FREE_EDGE },
      ]),
    ).toEqual([]);
  });

  it('keeps no plan for a spectator', () => {
    expect(
      listStandingPlans({ ...MIDGAME, viewer: { kind: 'spectator' } }, [
        { kind: 'road', edge: FREE_EDGE },
      ]),
    ).toEqual([]);
  });
});

describe('togglePlan', () => {
  it('adds a planned build, takes it back on a second tap and ignores any other action', () => {
    const road: Action = { type: 'place-road', edge: 4 };
    const settlement: Action = { type: 'place-settlement', vertex: 4 };
    const city: Action = { type: 'place-city', vertex: 4 };
    const once = togglePlan([], road);
    expect(once).toEqual([{ kind: 'road', edge: 4 }]);
    const all = togglePlan(togglePlan(once, settlement), city);
    expect(all).toEqual([
      { kind: 'road', edge: 4 },
      { kind: 'settlement', vertex: 4 },
      { kind: 'city', vertex: 4 },
    ]);
    expect(togglePlan(all, settlement)).toEqual([
      { kind: 'road', edge: 4 },
      { kind: 'city', vertex: 4 },
    ]);
    expect(togglePlan(all, road)).toEqual([
      { kind: 'settlement', vertex: 4 },
      { kind: 'city', vertex: 4 },
    ]);
    expect(togglePlan(once, { type: 'place-road', edge: 5 })).toHaveLength(2);
    expect(togglePlan(once, { type: 'roll' })).toEqual(once);
  });
});

describe('selectPlanChoice', () => {
  it('plans the chosen road, settlement or city during another turn only', () => {
    expect(selectPlanChoice(OFF_TURN, 'road')).toBe('road');
    expect(selectPlanChoice(OFF_TURN, 'city')).toBe('city');
    expect(selectPlanChoice(OFF_TURN, 'development-card')).toBeNull();
    expect(selectPlanChoice(OFF_TURN, null)).toBeNull();
    expect(selectPlanChoice(viewAs(ACTIVE), 'road')).toBeNull();
  });
});

describe('canPlanBuild', () => {
  const FRESH = viewAs(WAITING, { roads: [] });
  const UPGRADED = viewAs(WAITING, {
    buildings: OFF_TURN.buildings.map((building) => ({ ...building, kind: 'city' })),
  });

  it('plans each build the board has a spot for, during another turn only', () => {
    expect(canPlanBuild(OFF_TURN, [], 'road')).toBe(true);
    expect(canPlanBuild(OFF_TURN, [], 'settlement')).toBe(true);
    expect(canPlanBuild(OFF_TURN, [], 'city')).toBe(true);
    expect(canPlanBuild(OFF_TURN, [], 'development-card')).toBe(false);
    expect(canPlanBuild(viewAs(ACTIVE), [], 'road')).toBe(false);
  });

  it('plans no settlement with no free corner in reach, and no city with no settlement left', () => {
    expect(canPlanBuild(FRESH, [], 'settlement')).toBe(false);
    expect(canPlanBuild(FRESH, [], 'road')).toBe(true);
    expect(canPlanBuild(UPGRADED, [], 'city')).toBe(false);
  });

  it('plans no road once the network of the seat has no free edge left', () => {
    const walledIn = viewAs(WAITING, {
      roads: OFF_TURN.board.edges.map((edge) => ({ edge: edge.id, seat: ACTIVE })),
    });
    expect(canPlanBuild(walledIn, [], 'road')).toBe(false);
  });

  it('opens a settlement once planned roads reach a free corner', () => {
    const plans: PlannedBuild[] = OFF_TURN.board.edges.map((edge) => ({
      kind: 'road',
      edge: edge.id,
    }));
    expect(canPlanBuild(FRESH, plans, 'settlement')).toBe(true);
  });
});

describe('showPlanTargets', () => {
  it('offers the plan spots on the shown board, and leaves it alone with no plan choice', () => {
    const shown = { ...OFF_TURN, legalActions: [] };
    expect(showPlanTargets(OFF_TURN, shown, [], null)).toBe(shown);
    const planned = showPlanTargets(OFF_TURN, shown, [], 'city');
    expect(planned.legalActions).toEqual(listPlanActions(OFF_TURN, [], 'city'));
  });
});

describe('listPlanActions across kinds', () => {
  it('takes back only a planned build of the kind asked, never another kind on the same number', () => {
    const busy = OFF_TURN.buildings[0]?.vertex ?? 0;
    const settlements = readSpots(
      listPlanActions(OFF_TURN, [{ kind: 'road', edge: busy }], 'settlement'),
    );
    expect(settlements).not.toContain(busy);
  });
});
