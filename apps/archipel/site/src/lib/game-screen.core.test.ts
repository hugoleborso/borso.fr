import type { TradeOffer } from '@domain/game-state.types';
import type { RushState } from '@domain/rush/rush.types';
import { describe, expect, it } from 'vitest';
import { makeFixtureCache, makeFixtureView } from './game-cache.test-utils';
import {
  countBuildings,
  countOwnPanel,
  countOwnCards,
  countOwnPoints,
  isOfferable,
  listOfferedOfType,
  listOpponentPanels,
  listOtherSeats,
  listRobbablePanels,
  listSeatColours,
  nameOfferParty,
  paintFrom,
  type PanelState,
  isOwingDecision,
  projectPanels,
  rankSeats,
  readCornerAction,
  selectActiveDeadline,
  selectActiveSeat,
  selectCornerAction,
  selectDiscardDecision,
  selectLastRoll,
  selectOwnDecision,
  selectBlockerMover,
  selectOwnSeat,
  selectPanelsPerRow,
  selectSetupProgress,
  selectStealDecision,
  selectTradeMoment,
} from './game-screen.core';

const TURN = { seat: 0, number: 5, hasRolled: true, buildWindow: null };
const RUSH: RushState = {
  interval: 3,
  clock: { kind: 'running', nextRollAt: '2026-12-21T10:00:00.000Z' },
  votedDone: [],
  nextBlockerMover: 0,
};
const MOMENT = '2026-12-20T10:00:00.000Z';

function makeOffer(change: Partial<TradeOffer> = {}): TradeOffer {
  return {
    id: 1,
    from: 0,
    give: { wood: 1 },
    receive: { ore: 1 },
    recipients: [1, 3],
    answers: [],
    expiresAt: null,
    ...change,
  };
}

function makePanel(change: Partial<PanelState>): PanelState {
  const [panel] = projectPanels(makeFixtureCache());
  if (panel === undefined) throw new RangeError('The fixture has no seat');
  return {
    ...panel,
    isActive: false,
    isAwaited: false,
    isConnected: true,
    isMovingBlocker: false,
    ...change,
  };
}

// @FollowsBlueprint test-pure-unit
describe('selectOwnSeat', () => {
  it('reads the seat of a seated viewer and none for a spectator', () => {
    expect(selectOwnSeat(makeFixtureView())).toBe(0);
    expect(selectOwnSeat(makeFixtureView({}, { kind: 'spectator' }))).toBeNull();
  });
});

describe('selectActiveSeat', () => {
  it('follows the setup order during setup', () => {
    const view = makeFixtureView();
    expect(selectActiveSeat(view)).toBe(view.setup?.order[0]);
    expect(
      selectActiveSeat(
        makeFixtureView({ setup: { order: [0], step: 3, awaiting: 'road', lastBuilding: null } }),
      ),
    ).toBeNull();
  });

  it('answers none between turns', () => {
    expect(
      selectActiveSeat(makeFixtureView({ phase: 'main', setup: null, turn: null })),
    ).toBeNull();
  });

  it('gives the build window seat before the turn seat', () => {
    expect(selectActiveSeat(makeFixtureView({ phase: 'main', setup: null, turn: TURN }))).toBe(0);
    expect(
      selectActiveSeat(
        makeFixtureView({
          phase: 'main',
          setup: null,
          turn: { ...TURN, buildWindow: { seat: 2, remaining: [] } },
        }),
      ),
    ).toBe(2);
  });
});

describe('projectPanels in a rush', () => {
  it('marks the seats that voted the interval done', () => {
    const view = makeFixtureView({ rush: { ...RUSH, votedDone: [1] } });
    expect(projectPanels(makeFixtureCache({ view })).map((panel) => panel.hasVotedDone)).toEqual([
      false,
      true,
      false,
      false,
    ]);
  });

  it('marks the seat that moves the blocker during the pause of a seven, and none otherwise', () => {
    const paused = makeFixtureView({
      rush: { ...RUSH, nextBlockerMover: 2, clock: { kind: 'paused', setAside: [] } },
    });
    const movers = (view: ReturnType<typeof makeFixtureView>) =>
      projectPanels(makeFixtureCache({ view })).map((panel) => panel.isMovingBlocker);
    expect(selectBlockerMover(paused)).toBe(2);
    expect(movers(paused)).toEqual([false, false, true, false]);
    expect(
      selectBlockerMover(makeFixtureView({ rush: { ...RUSH, nextBlockerMover: 2 } })),
    ).toBeNull();
    expect(selectBlockerMover(makeFixtureView())).toBeNull();
  });
});

describe('projectPanels', () => {
  it('joins each seat with its table entry', () => {
    const panels = projectPanels(makeFixtureCache());
    expect(panels.map((panel) => [panel.nickname, panel.colour, panel.botLevel])).toEqual([
      ['Camille', 'red', null],
      ['Hugo', 'blue', null],
      ['', 'orange', 'casual'],
      ['Inès', 'white', null],
    ]);
  });

  it('marks presence, awards, takeover and awaited seats', () => {
    const base = makeFixtureView();
    const view = makeFixtureView({
      phase: 'main',
      setup: null,
      turn: TURN,
      awards: { longestRoad: 1, largestArmy: 3 },
      pending: [{ kind: 'discard', seat: 3, count: 4, cause: 'seven' }],
      seats: base.seats.map((seat) =>
        seat.seat === 1
          ? { ...seat, controller: { kind: 'taken-over', reason: 'absent', since: MOMENT } }
          : seat,
      ),
    });
    const panels = projectPanels(makeFixtureCache({ view, table: [], connectedSeats: [0] }));
    expect(panels.map((panel) => panel.isConnected)).toEqual([true, false, false, false]);
    expect(panels.map((panel) => panel.colour)).toEqual(['red', 'red', 'red', 'red']);
    expect(panels.map((panel) => panel.nickname)).toEqual(['', '', '', '']);
    expect(panels.map((panel) => panel.hasLongestRoad)).toEqual([false, true, false, false]);
    expect(panels.map((panel) => panel.hasLargestArmy)).toEqual([false, false, false, true]);
    expect(panels.map((panel) => panel.isTakenOver)).toEqual([false, true, false, false]);
    expect(panels.map((panel) => panel.botLevel)).toEqual([null, 'casual', null, null]);
    expect(panels.map((panel) => panel.isAwaited)).toEqual([false, false, false, true]);
    expect(panels.map((panel) => panel.isActive)).toEqual([true, false, false, false]);
  });

  it('counts a bot as present', () => {
    expect(projectPanels(makeFixtureCache({ connectedSeats: [] }))[2]?.isConnected).toBe(true);
  });

  it('shows each recipient answer to the own offer', () => {
    const offer = makeOffer({ answers: [{ seat: 1, answer: { kind: 'accept' } }] });
    const panels = projectPanels(makeFixtureCache({ view: makeFixtureView({ trades: [offer] }) }));
    expect(panels.map((panel) => panel.answer)).toEqual([null, 'accept', null, 'waiting']);
    expect(panels.map((panel) => panel.counter)).toEqual([null, null, null, null]);
    const noOffer = projectPanels(makeFixtureCache({ view: makeFixtureView({ trades: [] }) }));
    expect(noOffer.map((panel) => panel.counter)).toEqual([null, null, null, null]);
  });

  it('carries on the panel of a seat what its counter-offer makes the proposer give and receive', () => {
    const answer = { kind: 'counter', give: { ore: 1 }, receive: { wool: 2 } } as const;
    const offer = makeOffer({ answers: [{ seat: 1, answer }] });
    const panels = projectPanels(makeFixtureCache({ view: makeFixtureView({ trades: [offer] }) }));
    expect(panels.map((panel) => panel.counter)).toEqual([
      null,
      { give: { wool: 2 }, receive: { ore: 1 } },
      null,
      null,
    ]);
  });
});

describe('listOpponentPanels', () => {
  it('leaves the own seat out', () => {
    expect(
      listOpponentPanels(projectPanels(makeFixtureCache()), 0).map((panel) => panel.seat),
    ).toEqual([1, 2, 3]);
  });
});

describe('listSeatColours', () => {
  it('reads each seat colour and falls back to red', () => {
    expect(listSeatColours(makeFixtureCache())).toEqual(['red', 'blue', 'orange', 'white']);
    expect(listSeatColours(makeFixtureCache({ table: [] }))).toEqual(['red', 'red', 'red', 'red']);
  });
});

describe('countOwnPoints', () => {
  it('adds the hidden victory point cards to the public points', () => {
    const base = makeFixtureView();
    const ownHand =
      base.ownHand === null ? null : { ...base.ownHand, developmentCards: { 'victory-point': 2 } };
    expect(countOwnPoints(makeFixtureView({ ownHand }))).toBe(2);
  });

  it('counts nothing for a spectator', () => {
    expect(countOwnPoints(makeFixtureView({ ownHand: null }, { kind: 'spectator' }))).toBe(0);
  });
});

describe('countOwnCards', () => {
  it('adds the cards in hand', () => {
    const base = makeFixtureView();
    const ownHand = base.ownHand === null ? null : { ...base.ownHand, hand: { wood: 2, ore: 1 } };
    expect(countOwnCards(makeFixtureView({ ownHand }))).toBe(3);
    expect(countOwnCards(makeFixtureView({ ownHand: null }))).toBe(0);
  });
});

describe('selectCornerAction', () => {
  it('offers the roll first, then the build window pass, then the end of turn', () => {
    const roll = { type: 'roll' } as const;
    const pass = { type: 'pass-build-window' } as const;
    const end = { type: 'end-turn' } as const;
    expect(selectCornerAction(makeFixtureView({ legalActions: [end, pass, roll] }))).toEqual({
      kind: 'roll',
      action: roll,
    });
    expect(selectCornerAction(makeFixtureView({ legalActions: [end, pass] }))).toEqual({
      kind: 'pass-build-window',
      action: pass,
    });
    expect(selectCornerAction(makeFixtureView({ legalActions: [end] }))).toEqual({
      kind: 'end-turn',
      action: end,
    });
    expect(
      selectCornerAction(makeFixtureView({ phase: 'main', setup: null, legalActions: [] })),
    ).toEqual({ kind: 'wait' });
  });
});

describe('selectCornerAction during setup', () => {
  it('shows the piece the viewer has to place', () => {
    expect(
      selectCornerAction(
        makeFixtureView({ legalActions: [{ type: 'place-settlement', vertex: 3 }] }),
      ),
    ).toEqual({ kind: 'place-settlement' });
    expect(
      selectCornerAction(makeFixtureView({ legalActions: [{ type: 'place-road', edge: 3 }] })),
    ).toEqual({ kind: 'place-road' });
    expect(selectCornerAction(makeFixtureView({ legalActions: [] }))).toEqual({ kind: 'wait' });
  });
});

describe('readCornerAction', () => {
  it('reads the action a corner sends, none for a waiting one', () => {
    expect(readCornerAction({ kind: 'roll', action: { type: 'roll' } })).toEqual({ type: 'roll' });
    expect(readCornerAction({ kind: 'place-road' })).toBeNull();
  });
});

describe('selectOwnDecision', () => {
  it('finds the own discard, steal or blocker move and skips the others', () => {
    const discard = { kind: 'discard', seat: 0, count: 4, cause: 'seven' } as const;
    expect(
      selectOwnDecision(
        makeFixtureView({
          pending: [{ kind: 'discard', seat: 1, count: 4, cause: 'seven' }, discard],
        }),
      ),
    ).toEqual(discard);
    const steal = { kind: 'steal', seat: 0, victims: [1] } as const;
    expect(selectOwnDecision(makeFixtureView({ pending: [steal] }))).toEqual(steal);
    const move = { kind: 'move-blocker', seat: 0, blockers: ['blocker'] } as const;
    expect(selectOwnDecision(makeFixtureView({ pending: [move] }))).toEqual(move);
    expect(selectOwnDecision(makeFixtureView({ pending: [] }))).toBeNull();
  });

  it('skips an own decision of a later slice', () => {
    expect(
      selectOwnDecision(makeFixtureView({ pending: [{ kind: 'choose-gold', seat: 0, count: 1 }] })),
    ).toBeNull();
  });

  it('pulls the discard and the steal apart', () => {
    const discard = makeFixtureView({
      pending: [{ kind: 'discard', seat: 0, count: 4, cause: 'seven' }],
    });
    const steal = makeFixtureView({ pending: [{ kind: 'steal', seat: 0, victims: [1] }] });
    expect(selectDiscardDecision(discard)?.count).toBe(4);
    expect(selectDiscardDecision(steal)).toBeNull();
    expect(selectStealDecision(steal)?.victims).toEqual([1]);
    expect(selectStealDecision(discard)).toBeNull();
  });
});

describe('selectTradeMoment', () => {
  it('shows nothing to a spectator', () => {
    expect(
      selectTradeMoment(makeFixtureView({ trades: [makeOffer()] }, { kind: 'spectator' })),
    ).toEqual({ kind: 'none' });
  });

  it('shows the own offer, then an offer made to the viewer', () => {
    const own = makeOffer();
    const incoming = makeOffer({ id: 2, from: 1, recipients: [0] });
    expect(selectTradeMoment(makeFixtureView({ trades: [incoming, own] }))).toEqual({
      kind: 'own-offer',
      offer: own,
    });
    expect(selectTradeMoment(makeFixtureView({ trades: [incoming] }))).toEqual({
      kind: 'incoming-offer',
      offer: incoming,
    });
    expect(
      selectTradeMoment(makeFixtureView({ trades: [makeOffer({ from: 1, recipients: [3] })] })),
    ).toEqual({ kind: 'none' });
  });

  it('leaves the offers made to the viewer to the rush bar during a rush', () => {
    const incoming = makeOffer({ id: 2, from: 1, recipients: [0] });
    expect(selectTradeMoment(makeFixtureView({ rush: RUSH, trades: [incoming] }))).toEqual({
      kind: 'none',
    });
  });
});

describe('selectLastRoll', () => {
  it('reads the newest dice', () => {
    expect(selectLastRoll(makeFixtureView({ diceHistory: [] }))).toBeNull();
    const diceHistory = [
      { revision: 1, dice: [1, 2] as const, eventDie: null, roller: 0 },
      { revision: 2, dice: [6, 1] as const, eventDie: null, roller: 1 },
    ];
    expect(selectLastRoll(makeFixtureView({ diceHistory }))).toEqual([6, 1]);
  });
});

describe('selectActiveDeadline', () => {
  it('reads the turn timer or the build window, not the others', () => {
    expect(
      selectActiveDeadline(
        makeFixtureView({ deadlines: [{ kind: 'bot-due', seat: 2, at: MOMENT }] }),
      ),
    ).toBeNull();
    expect(
      selectActiveDeadline(
        makeFixtureView({ deadlines: [{ kind: 'turn-timer', seat: 0, at: MOMENT }] }),
      ),
    ).toBe(MOMENT);
    expect(
      selectActiveDeadline(
        makeFixtureView({ deadlines: [{ kind: 'build-window', seat: 0, at: MOMENT }] }),
      ),
    ).toBe(MOMENT);
  });
});

describe('selectActiveDeadline in a rush', () => {
  it('counts down to the roll, never to the delay of a seat that owes a decision', () => {
    const delay = { kind: 'turn-timer', seat: 1, at: MOMENT } as const;
    const roll = { kind: 'rush-roll', at: '2026-12-21T10:00:30.000Z' } as const;
    expect(selectActiveDeadline(makeFixtureView({ rush: RUSH, deadlines: [delay, roll] }))).toBe(
      roll.at,
    );
    expect(selectActiveDeadline(makeFixtureView({ rush: RUSH, deadlines: [delay] }))).toBeNull();
    expect(selectActiveDeadline(makeFixtureView({ deadlines: [roll] }))).toBeNull();
  });
});

describe('isOwingDecision', () => {
  it('is true only for the viewer whose own decision is pending', () => {
    const view = makeFixtureView({ pending: [{ kind: 'choose-aqueduct-resource', seat: 0 }] });
    expect(isOwingDecision(view)).toBe(true);
    expect(isOwingDecision({ ...view, viewer: { kind: 'seat', seat: 1 } })).toBe(false);
    expect(isOwingDecision({ ...view, viewer: { kind: 'spectator' } })).toBe(false);
  });
});

describe('listOfferedOfType', () => {
  it('keeps the legal actions of one type', () => {
    const view = makeFixtureView({
      legalActions: [{ type: 'roll' }, { type: 'place-road', edge: 11 }],
    });
    expect(listOfferedOfType(view, 'place-road')).toEqual([{ type: 'place-road', edge: 11 }]);
  });
});

describe('selectSetupProgress', () => {
  it('answers null outside setup', () => {
    expect(selectSetupProgress(makeFixtureView({ phase: 'main', setup: null }))).toBeNull();
    expect(selectSetupProgress(makeFixtureView({ setup: null }))).toBeNull();
  });

  it('counts the placement of each round', () => {
    const order = [0, 1, 1, 0];
    expect(
      selectSetupProgress(
        makeFixtureView({ setup: { order, step: 0, awaiting: 'settlement', lastBuilding: null } }),
      ),
    ).toEqual({
      current: 0,
      isOwnTurn: true,
    });
    expect(
      selectSetupProgress(
        makeFixtureView({ setup: { order, step: 1, awaiting: 'road', lastBuilding: null } }),
      ),
    ).toEqual({
      current: 1,
      isOwnTurn: false,
    });
    expect(
      selectSetupProgress(
        makeFixtureView({ setup: { order, step: 3, awaiting: 'settlement', lastBuilding: null } }),
      ),
    ).toEqual({
      current: 2,
      isOwnTurn: true,
    });
  });
});

describe('rankSeats', () => {
  it('puts the winner first, then the most points', () => {
    const panels = [
      makePanel({ seat: 0, points: 8 }),
      makePanel({ seat: 1, points: 10 }),
      makePanel({ seat: 2, points: 9 }),
    ];
    expect(rankSeats(panels, 2).map((panel) => panel.seat)).toEqual([2, 1, 0]);
    expect(rankSeats(panels.toReversed(), 0).map((panel) => panel.seat)).toEqual([0, 1, 2]);
    expect(rankSeats(panels, 0).map((panel) => panel.seat)).toEqual([0, 1, 2]);
  });
});

describe('isOfferable', () => {
  it('is true on the own turn outside the build window', () => {
    expect(isOfferable(makeFixtureView({ phase: 'main', setup: null, turn: TURN }))).toBe(true);
    expect(
      isOfferable(makeFixtureView({ phase: 'main', setup: null, turn: { ...TURN, seat: 1 } })),
    ).toBe(false);
    expect(
      isOfferable(
        makeFixtureView({
          phase: 'main',
          setup: null,
          turn: { ...TURN, buildWindow: { seat: 0, remaining: [] } },
        }),
      ),
    ).toBe(false);
    expect(isOfferable(makeFixtureView({ phase: 'setup', turn: TURN }))).toBe(false);
  });

  it('is true for every seated player while a rush is live', () => {
    expect(isOfferable(makeFixtureView({ phase: 'rush-live', turn: null, rush: RUSH }))).toBe(true);
    expect(isOfferable(makeFixtureView({ phase: 'rush-paused', turn: null, rush: RUSH }))).toBe(
      false,
    );
    expect(
      isOfferable(makeFixtureView({ phase: 'rush-live', rush: RUSH }, { kind: 'spectator' })),
    ).toBe(false);
  });
});

describe('listOtherSeats', () => {
  it('lists every seat but the own one', () => {
    expect(listOtherSeats(makeFixtureView())).toEqual([1, 2, 3]);
  });
});

describe('countBuildings', () => {
  it('counts one seat buildings of one kind', () => {
    const buildings = [
      { vertex: 1, seat: 0, kind: 'settlement' },
      { vertex: 2, seat: 0, kind: 'city' },
      { vertex: 3, seat: 1, kind: 'settlement' },
    ] as const;
    expect(countBuildings(makeFixtureView({ buildings }), 0, 'settlement')).toBe(1);
  });
});

describe('listRobbablePanels', () => {
  it('keeps the panels of the victims', () => {
    expect(
      listRobbablePanels(projectPanels(makeFixtureCache()), [1, 3]).map((panel) => panel.seat),
    ).toEqual([1, 3]);
  });
});

describe('selectPanelsPerRow', () => {
  it('shows a spectator a square of four panels and three per row otherwise', () => {
    expect(selectPanelsPerRow(4, true)).toBe(2);
    expect(selectPanelsPerRow(4, false)).toBe(3);
    expect(selectPanelsPerRow(5, true)).toBe(3);
  });
});

describe('seat-specific projections', () => {
  it('marks only the seats a pending decision waits on', () => {
    const view = makeFixtureView({
      phase: 'main',
      setup: null,
      turn: TURN,
      pending: [
        { kind: 'discard', seat: 1, count: 4, cause: 'seven' },
        { kind: 'discard', seat: 3, count: 4, cause: 'seven' },
      ],
    });
    expect(projectPanels(makeFixtureCache({ view })).map((panel) => panel.isAwaited)).toEqual([
      false,
      true,
      false,
      true,
    ]);
  });

  it('counts the points of the viewer seat, not another', () => {
    const base = makeFixtureView({}, { kind: 'seat', seat: 1 });
    const view = {
      ...base,
      ownHand: null,
      seats: base.seats.map((seat) => ({ ...seat, publicVictoryPoints: seat.seat + 3 })),
    };
    expect(countOwnPoints(view)).toBe(4);
  });

  it('waits outside setup when only a placement is legal', () => {
    expect(
      selectCornerAction(
        makeFixtureView({
          phase: 'main',
          setup: null,
          turn: TURN,
          legalActions: [{ type: 'place-settlement', vertex: 3 }],
        }),
      ),
    ).toEqual({ kind: 'wait' });
  });

  it('reads the latest of several rolls', () => {
    const rolls = [
      { revision: 1, dice: [1, 2], eventDie: null, roller: 0 },
      { revision: 2, dice: [3, 4], eventDie: null, roller: 1 },
      { revision: 3, dice: [5, 6], eventDie: null, roller: 2 },
    ] as const;
    expect(selectLastRoll(makeFixtureView({ diceHistory: rolls }))).toEqual([5, 6]);
  });

  it('starts the second round at the first placement past half the order', () => {
    const view = makeFixtureView({
      setup: { order: [0, 1, 1, 0], step: 2, awaiting: 'settlement', lastBuilding: null },
    });
    expect(selectSetupProgress(view)?.current).toBe(2);
  });

  it('offers no trade while setup has no turn', () => {
    expect(isOfferable(makeFixtureView())).toBe(false);
  });

  it('counts the buildings of one seat and one kind', () => {
    const view = makeFixtureView({
      buildings: [
        { vertex: 1, seat: 0, kind: 'settlement' },
        { vertex: 2, seat: 0, kind: 'city' },
        { vertex: 3, seat: 1, kind: 'settlement' },
        { vertex: 4, seat: 0, kind: 'settlement' },
      ],
    });
    expect(countBuildings(view, 0, 'settlement')).toBe(2);
    expect(countBuildings(view, 0, 'city')).toBe(1);
  });

  it('finds no discard or steal without a pending decision', () => {
    const view = makeFixtureView({ pending: [] });
    expect(selectDiscardDecision(view)).toBeNull();
    expect(selectStealDecision(view)).toBeNull();
  });

  it('finds an offer sent to the viewer among other recipients', () => {
    const offer = makeOffer({ from: 1, recipients: [3, 0] });
    expect(selectTradeMoment(makeFixtureView({ trades: [offer] }))).toEqual({
      kind: 'incoming-offer',
      offer,
    });
  });

  it('finds no trade moment for a spectator even when offers are open', () => {
    const view = makeFixtureView(
      { trades: [makeOffer({ from: 1, recipients: [0, 3] })] },
      { kind: 'spectator' },
    );
    expect(selectTradeMoment(view)).toEqual({ kind: 'none' });
  });
});

function paintSeat(seat: number): { body: string; ink: string } | null {
  return seat === 9 ? null : { body: `body-${seat}`, ink: `ink-${seat}` };
}

function nameSeat(seat: number): string {
  return `seat ${seat}`;
}

describe('the props the game screen hands its parts', () => {
  it('paints a shown reaction in its sender colours, and leaves a nameless one unpainted', () => {
    expect(paintFrom(null, paintSeat)).toBeNull();
    expect(paintFrom({ id: 1, from: 2 }, paintSeat)).toEqual({
      id: 1,
      from: 2,
      paint: { body: 'body-2', ink: 'ink-2' },
    });
    expect(paintFrom({ id: 2, from: null }, paintSeat)?.paint).toBeNull();
  });

  it('names the proposer of an offer with its colours, and nobody without an offer or a seat', () => {
    expect(nameOfferParty(1, paintSeat, nameSeat)).toEqual({
      body: 'body-1',
      ink: 'ink-1',
      name: 'seat 1',
    });
    expect(nameOfferParty(null, paintSeat, nameSeat)).toBeNull();
    expect(nameOfferParty(9, paintSeat, nameSeat)).toBeNull();
  });

  it('adds the own points and card count to the own panel', () => {
    const cache = makeFixtureCache();
    const [first] = projectPanels(cache);
    expect(countOwnPanel(null, cache.view)).toBeNull();
    expect(countOwnPanel(first ?? null, cache.view)).toMatchObject({
      seat: 0,
      points: countOwnPoints(cache.view),
      handCount: countOwnCards(cache.view),
    });
  });
});
