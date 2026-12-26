import type { HandCard } from '@domain/board/board.types';
import type { TradeOffer } from '@domain/game-state.types';
import type {
  CitiesPublicState,
  OwnHand,
  SeaPublicState,
  SeatView,
} from '@domain/views/seat-view.types';
import { describe, expect, it } from 'vitest';
import { makeFixtureView } from './game-cache.test-utils';
import {
  canLiftHandCards,
  selectPressManner,
  previewPlacement,
  selectAwaitedAction,
  projectHandCards,
  projectOfferAnswers,
  selectBankRate,
  selectBottomMode,
  selectCardConcept,
  selectGivenPress,
  selectHandStack,
  selectDockMode,
  isStackEmpty,
  selectRemainingCount,
  selectSetupStepState,
  selectShownTypes,
} from './game-hand.core';
import { PLACEMENT_TYPES } from './board/board-targets.core';
import { EMPTY_DRAFT } from './trade-draft.core';

const TURN = { seat: 0, number: 5, hasRolled: true, buildWindow: null };
const OWN_HAND: OwnHand = {
  hand: {},
  developmentCards: {},
  developmentCardsBoughtThisTurn: {},
  peek: null,
  progressCards: null,
};
const STARTED = { give: { wood: 1 }, receive: {} };
const CITIES: CitiesPublicState = {
  barbarianPosition: 0,
  barbarianAttacks: 0,
  seats: [],
  defenders: [],
  cityWalls: [],
  metropolises: [],
  merchant: null,
  chosenDice: null,
  barbarianStrength: 0,
};
const SEA: SeaPublicState = { ships: [], pirate: null, islandBonuses: [] };
const cities = CITIES;

function withHand(change: Partial<OwnHand>, view: Partial<SeatView> = {}): SeatView {
  return makeFixtureView({ ...view, ownHand: { ...OWN_HAND, ...change } });
}

function makeOffer(change: Partial<TradeOffer> = {}): TradeOffer {
  return {
    id: 1,
    from: 1,
    give: { wood: 1 },
    receive: { ore: 1 },
    recipients: [0],
    answers: [],
    expiresAt: null,
    ...change,
  };
}

function makeOwnOffer(id: number, from: number, give: TradeOffer['give']): TradeOffer {
  return { id, from, give, receive: { ore: 1 }, recipients: [1], answers: [], expiresAt: null };
}

// @FollowsBlueprint test-pure-unit
describe('projectHandCards', () => {
  it('shows each resource with its count, what is lifted and the best rate on the own turn', () => {
    const base = makeFixtureView();
    const port = base.board.ports.find((candidate) => candidate.trade.kind === 'resource');
    if (port?.trade.kind !== 'resource') throw new Error('no resource port');
    const served = port.trade.resource;
    const view = withHand(
      { hand: { wood: 3 } },
      {
        phase: 'main',
        turn: TURN,
        buildings: [{ vertex: port.vertices[0], seat: 0, kind: 'settlement' }],
      },
    );
    const cards = projectHandCards(view, { give: { wood: 1 }, receive: {} });
    expect(cards.find((card) => card.card === 'wood')).toMatchObject({ count: 3, lifted: 1 });
    expect(cards.find((card) => card.card === served)?.rate).toBe(2);
    expect(cards.filter((card) => card.card !== served).map((card) => card.rate)).toEqual([
      4, 4, 4, 4,
    ]);
  });

  it('leaves the cards of the own open offers out of the counts while they are open', () => {
    const view = withHand(
      { hand: { wood: 3, brick: 1, wheat: 2 } },
      {
        phase: 'main',
        turn: TURN,
        trades: [
          makeOwnOffer(1, 0, { wood: 1 }),
          makeOwnOffer(2, 0, { wood: 1, brick: 2 }),
          makeOwnOffer(3, 1, { wheat: 2 }),
        ],
      },
    );
    const counts = projectHandCards(view, EMPTY_DRAFT).map((card) => [card.card, card.count]);
    expect(counts).toEqual([
      ['wood', 1],
      ['brick', 0],
      ['wheat', 2],
      ['wool', 0],
      ['ore', 0],
    ]);
    const watching = makeFixtureView(
      { trades: [makeOwnOffer(1, 0, { wood: 1 })] },
      { kind: 'spectator' },
    );
    expect(projectHandCards(watching, EMPTY_DRAFT).every((card) => card.count === 0)).toBe(true);
  });

  it('shows the rates before the roll of the own turn and hides them on another seat turn', () => {
    const rolling = withHand({}, { phase: 'roll', turn: { ...TURN, hasRolled: false } });
    expect(projectHandCards(rolling, EMPTY_DRAFT).map((card) => card.rate)).toEqual([
      4, 4, 4, 4, 4,
    ]);
    const waiting = withHand({}, { phase: 'main', turn: { ...TURN, seat: 1 } });
    expect(projectHandCards(waiting, EMPTY_DRAFT).every((card) => card.rate === null)).toBe(true);
    const watching = makeFixtureView({ phase: 'main', turn: TURN }, { kind: 'spectator' });
    expect(projectHandCards(watching, EMPTY_DRAFT).every((card) => card.rate === null)).toBe(true);
  });

  it('shows only the resources outside the city expansion', () => {
    expect(projectHandCards(makeFixtureView(), EMPTY_DRAFT).map((card) => card.card)).toEqual([
      'wood',
      'brick',
      'wheat',
      'wool',
      'ore',
    ]);
  });

  it('shows an empty hand to a spectator', () => {
    expect(
      projectHandCards(makeFixtureView({ ownHand: null }), EMPTY_DRAFT).every(
        (card) => card.count === 0,
      ),
    ).toBe(true);
  });
});

describe('selectHandStack', () => {
  it('stacks the development cards in hand outside the city expansion', () => {
    expect(
      selectHandStack(
        withHand({ developmentCards: { knight: 2, 'victory-point': 1, monopoly: undefined } }),
      ),
    ).toStrictEqual({ kind: 'development', count: 3 });
    expect(selectHandStack(makeFixtureView({ ownHand: null }))).toStrictEqual({
      kind: 'development',
      count: 0,
    });
  });

  it('stacks the progress cards in hand with the city expansion', () => {
    expect(
      selectHandStack(withHand({ progressCards: { spy: 1, 'double-ore': 2 } }, { cities })),
    ).toStrictEqual({ kind: 'progress', count: 3 });
    expect(selectHandStack(withHand({ progressCards: null }, { cities }))).toStrictEqual({
      kind: 'progress',
      count: 0,
    });
    expect(selectHandStack(makeFixtureView({ ownHand: null, cities }))).toStrictEqual({
      kind: 'progress',
      count: 0,
    });
  });
});

describe('selectShownTypes', () => {
  it('shows every target during setup', () => {
    expect(selectShownTypes(makeFixtureView(), 'road', null)).toBeNull();
  });

  it('shows the blocker tiles while the own blocker has to move', () => {
    const view = makeFixtureView({
      phase: 'main',
      setup: null,
      pending: [{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }],
    });
    expect([...(selectShownTypes(view, null, null) ?? [])]).toEqual(['move-blocker']);
  });

  it('shows the chosen build only, and every kind of placement with none chosen', () => {
    const view = makeFixtureView({ phase: 'main', setup: null, pending: [] });
    expect([...(selectShownTypes(view, 'city', null) ?? [])]).toEqual(['place-city']);
    expect([...(selectShownTypes(view, 'ship', null) ?? [])]).toEqual(['place-ship', 'move-ship']);
    expect(selectShownTypes(view, null, null)).toEqual(PLACEMENT_TYPES);
  });

  it('shows the plays of the aimed progress card over any chosen build', () => {
    const view = makeFixtureView({ phase: 'main', setup: null, pending: [] });
    expect([...(selectShownTypes(view, 'road', 'blocker-sweep') ?? [])]).toEqual([
      'play-progress-card',
    ]);
  });

  it('shows the city to pillage or the spot for a displaced defender', () => {
    const pillage = makeFixtureView({
      phase: 'awaiting-decisions',
      setup: null,
      pending: [
        { kind: 'discard', seat: 0, count: 4, cause: 'seven' },
        { kind: 'choose-pillaged-city', seat: 0, cities: [3] },
      ],
    });
    expect([...(selectShownTypes(pillage, null, null) ?? [])]).toEqual(['choose-pillaged-city']);
    const relocate = makeFixtureView({
      phase: 'awaiting-decisions',
      setup: null,
      pending: [{ kind: 'relocate-defender', seat: 0, from: 5, level: 'basic' }],
    });
    expect([...(selectShownTypes(relocate, null, null) ?? [])]).toEqual(['relocate-defender']);
    const elsewhere = makeFixtureView({
      phase: 'awaiting-decisions',
      setup: null,
      pending: [{ kind: 'choose-pillaged-city', seat: 2, cities: [3] }],
    });
    expect(selectShownTypes(elsewhere, null, null)).toEqual(PLACEMENT_TYPES);
  });
});

describe('selectPressManner', () => {
  const idle = { isPlanning: false, chosenBuild: null, aimedCard: null };
  const main = { phase: 'main', setup: null, pending: [] } as const;

  it('hints at the spots while nothing is chosen, and plans outside the own turn', () => {
    const view = makeFixtureView(main);
    expect(selectPressManner(view, idle)).toBe('hint');
    expect(selectPressManner(view, { ...idle, isPlanning: true })).toBe('plan');
  });

  it('lights the spots once a build, a card, a decision or the setup calls for one', () => {
    const view = makeFixtureView(main);
    expect(selectPressManner(view, { ...idle, chosenBuild: 'road' })).toBe('place');
    expect(selectPressManner(view, { ...idle, aimedCard: 'blocker-sweep' })).toBe('place');
    const owing = makeFixtureView({
      ...main,
      pending: [{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }],
    });
    expect(selectPressManner(owing, idle)).toBe('place');
    expect(selectPressManner(makeFixtureView(), idle)).toBe('place');
  });
});

describe('selectDockMode', () => {
  const none = { kind: 'none' } as const;
  const incoming = { kind: 'incoming-offer', offer: makeOffer() } as const;

  it('confirms a placement first', () => {
    expect(selectDockMode({ kind: 'own-offer', offer: makeOffer() }, EMPTY_DRAFT, true)).toBe(
      'confirm',
    );
  });

  it('shows the own offer, then an incoming offer or its counter', () => {
    expect(selectDockMode({ kind: 'own-offer', offer: makeOffer() }, EMPTY_DRAFT, false)).toBe(
      'own-offer',
    );
    expect(selectDockMode(incoming, EMPTY_DRAFT, false)).toBe('incoming-offer');
    expect(selectDockMode(incoming, STARTED, false)).toBe('counter');
  });

  it('shows the draft, or the log at rest', () => {
    expect(selectDockMode(none, STARTED, false)).toBe('draft');
    expect(selectDockMode(none, EMPTY_DRAFT, false)).toBe('log');
  });
});

describe('selectBottomMode', () => {
  it('gives way to any started draft, and picks setup or build otherwise', () => {
    expect(selectBottomMode(EMPTY_DRAFT, false)).toBe('build');
    expect(selectBottomMode(EMPTY_DRAFT, true)).toBe('setup');
    expect(selectBottomMode(STARTED, false)).toBe('draft');
    expect(selectBottomMode({ give: {}, receive: { ore: 1 } }, false)).toBe('draft');
  });
});

const held = (card: HandCard, lifted: number, rate: number | null) => ({
  card,
  count: 4,
  lifted,
  rate,
});

describe('selectGivenPress', () => {
  const hand = [held('wood', 0, 4), { ...held('ore', 0, 4), count: 0 }];

  it('takes a given card back, and gives another only when the hand holds it', () => {
    expect(selectGivenPress({ card: 'wood', count: 1, isHeld: true }, [])).toBe('drop');
    expect(selectGivenPress({ card: 'wood', count: 0, isHeld: false }, hand)).toBe('lift');
    expect(selectGivenPress({ card: 'ore', count: 0, isHeld: false }, hand)).toBeNull();
    expect(selectGivenPress({ card: 'wool', count: 0, isHeld: false }, hand)).toBeNull();
  });
});

describe('selectBankRate', () => {
  it('reads the rate of the one card given, before the trade is whole', () => {
    expect(selectBankRate([held('wood', 1, 4), held('brick', 0, 2)], null)).toBe(4);
    expect(selectBankRate([held('wood', 0, 4), held('brick', 1, 2)], null)).toBe(2);
    expect(selectBankRate([held('wood', 1, null)], null)).toBeNull();
  });

  it('gives no rate for no card, nor for two that may each have their own', () => {
    expect(selectBankRate([held('wood', 0, 4)], null)).toBeNull();
    expect(selectBankRate([held('wood', 1, 4), held('brick', 1, 2)], null)).toBeNull();
  });

  it('takes the rate of the bank trade once there is one', () => {
    const bankTrade = { type: 'trade-with-bank', give: { wood: 2 }, receive: { ore: 1 } } as const;
    expect(selectBankRate([held('wood', 2, 4)], bankTrade)).toBe(2);
  });
});

describe('canLiftHandCards', () => {
  it('lifts cards to answer an offer or on the own turn', () => {
    expect(canLiftHandCards(makeFixtureView({ trades: [makeOffer()] }))).toBe(true);
    expect(
      canLiftHandCards(makeFixtureView({ phase: 'main', setup: null, turn: TURN, trades: [] })),
    ).toBe(true);
    expect(canLiftHandCards(makeFixtureView({ trades: [] }))).toBe(false);
  });
});

describe('projectOfferAnswers', () => {
  it('reads each recipient answer and what a counter asks', () => {
    const offer = makeOffer({
      from: 0,
      recipients: [1, 2, 3, 4],
      answers: [
        { seat: 1, answer: { kind: 'accept' } },
        { seat: 2, answer: { kind: 'refuse' } },
        { seat: 3, answer: { kind: 'counter', give: { ore: 2 }, receive: { wood: 1 } } },
      ],
    });
    expect(projectOfferAnswers(offer)).toEqual([
      { seat: 1, mark: 'accept', canConfirm: true, counter: null },
      { seat: 2, mark: 'refuse', canConfirm: false, counter: null },
      {
        seat: 3,
        mark: 'counter',
        canConfirm: true,
        counter: { give: { wood: 1 }, receive: { ore: 2 } },
      },
      { seat: 4, mark: 'waiting', canConfirm: false, counter: null },
    ]);
  });
});

describe('selectSetupStepState', () => {
  it('marks the steps before, at and after the current one', () => {
    expect([0, 1, 2].map((index) => selectSetupStepState(index, 1))).toEqual([
      'done',
      'current',
      'next',
    ]);
  });
});

describe('isStackEmpty', () => {
  it.each([
    ['progress', 0, true],
    ['progress', 1, false],
    ['development', 0, false],
  ] as const)('of %s cards, %i held, is %s', (kind, count, isEmpty) => {
    expect(isStackEmpty({ kind, count })).toBe(isEmpty);
  });
});

describe('selectRemainingCount', () => {
  it('never counts below zero', () => {
    expect(selectRemainingCount(3, 1)).toBe(2);
    expect(selectRemainingCount(1, 3)).toBe(0);
  });
});

describe('selectCardConcept', () => {
  it('draws every resource and commodity card', () => {
    expect(selectCardConcept('wood')).toBe('resource.wood');
    expect(selectCardConcept('paper')).toBe('commodity.paper');
  });
});

describe('projectHandCards with the city expansion', () => {
  it('adds the three commodities after the resources', () => {
    const view = withHand({ hand: { coin: 2 } }, { cities });
    const cards = projectHandCards(view, EMPTY_DRAFT);
    expect(cards.map((card) => card.card)).toStrictEqual([
      'wood',
      'brick',
      'wheat',
      'wool',
      'ore',
      'paper',
      'cloth',
      'coin',
    ]);
    expect(cards.at(-1)?.count).toBe(2);
  });
});

const DEFENDER_AT_FOUR = {
  vertex: 4,
  seat: 0,
  level: 'basic',
  isActive: false,
  hasActedThisTurn: false,
} as const;

describe('selectAwaitedAction', () => {
  const road = { type: 'place-road', edge: 4 } as const;
  const robber = { type: 'move-blocker', blocker: 'blocker', tile: 2 } as const;
  const sent = { isPending: true, variables: { action: robber, revisionSeen: 7 } };

  it('waits first on the placement to confirm, then on the action still being sent', () => {
    expect(selectAwaitedAction(road, sent, 7)).toBe(road);
    expect(selectAwaitedAction(null, sent, 7)).toBe(robber);
  });

  it('waits on nothing once the answer came, or once the table moved on', () => {
    expect(selectAwaitedAction(null, { ...sent, isPending: false }, 7)).toBeNull();
    expect(selectAwaitedAction(null, sent, 8)).toBeNull();
    expect(selectAwaitedAction(null, { isPending: true, variables: undefined }, 7)).toBeNull();
  });
});

describe('previewPlacement', () => {
  const view = makeFixtureView({
    buildings: [{ vertex: 3, seat: 0, kind: 'settlement' }],
    roads: [],
  });

  it('draws the piece waiting for confirmation and hides the other targets', () => {
    const settled = previewPlacement(view, { type: 'place-settlement', vertex: 9 });
    expect(settled.buildings).toContainEqual({ vertex: 9, seat: 0, kind: 'settlement' });
    expect(settled.legalActions).toEqual([]);
    expect(previewPlacement(view, { type: 'place-road', edge: 4 }).roads).toEqual([
      { edge: 4, seat: 0 },
    ]);
  });

  it('draws no waiting piece on a spot another seat took meanwhile, so two pieces never share a spot', () => {
    const taken = makeFixtureView({
      buildings: [{ vertex: 9, seat: 1, kind: 'settlement' }],
      roads: [{ edge: 3, seat: 1 }],
      sea: { ...SEA, ships: [{ edge: 7, seat: 1 }] },
      cities: { ...cities, defenders: [{ ...DEFENDER_AT_FOUR, seat: 1 }] },
    });
    expect(previewPlacement(taken, { type: 'place-road', edge: 3 }).roads).toEqual([
      { edge: 3, seat: 1 },
    ]);
    expect(previewPlacement(taken, { type: 'place-settlement', vertex: 9 }).buildings).toEqual([
      { vertex: 9, seat: 1, kind: 'settlement' },
    ]);
    expect(previewPlacement(taken, { type: 'place-ship', edge: 7 }).sea?.ships).toEqual([
      { edge: 7, seat: 1 },
    ]);
    expect(
      previewPlacement(taken, { type: 'build-defender', vertex: 4 }).cities?.defenders,
    ).toEqual([{ ...DEFENDER_AT_FOUR, seat: 1 }]);
    expect(previewPlacement(taken, { type: 'place-road', edge: 4 }).roads).toEqual([
      { edge: 3, seat: 1 },
      { edge: 4, seat: 0 },
    ]);
  });

  it('turns the settlement under a city into that city', () => {
    const withExtra = makeFixtureView({
      buildings: [...view.buildings, { vertex: 5, seat: 1, kind: 'settlement' }],
    });
    expect(previewPlacement(withExtra, { type: 'place-city', vertex: 3 }).buildings).toEqual([
      { vertex: 3, seat: 0, kind: 'city' },
      { vertex: 5, seat: 1, kind: 'settlement' },
    ]);
  });

  it('draws the ship, the wall or the basic defender waiting for confirmation', () => {
    const sea = previewPlacement(makeFixtureView({ sea: SEA }), { type: 'place-ship', edge: 7 });
    expect([sea.sea?.ships, sea.legalActions]).toStrictEqual([[{ edge: 7, seat: 0 }], []]);
    const walled = previewPlacement(makeFixtureView({ cities }), {
      type: 'build-city-wall',
      vertex: 3,
    });
    expect(walled.cities?.cityWalls).toStrictEqual([3]);
    const defended = previewPlacement(makeFixtureView({ cities }), {
      type: 'build-defender',
      vertex: 4,
    });
    expect(defended.cities?.defenders).toStrictEqual([
      { vertex: 4, seat: 0, level: 'basic', isActive: false, hasActedThisTurn: false },
    ]);
  });

  it('only hides the targets of an expansion piece the game does not have', () => {
    const plain = makeFixtureView({ legalActions: [{ type: 'end-turn' }] });
    for (const pending of [
      { type: 'place-ship', edge: 7 },
      { type: 'build-city-wall', vertex: 3 },
      { type: 'build-defender', vertex: 4 },
    ] as const) {
      const previewed = previewPlacement(plain, pending);
      expect([previewed.sea, previewed.cities, previewed.legalActions]).toStrictEqual([
        null,
        null,
        [],
      ]);
    }
  });

  it('leaves the view alone without a placement or a seat', () => {
    expect(previewPlacement(view, null)).toBe(view);
    expect(previewPlacement(view, { type: 'roll' })).toBe(view);
    const spectator = makeFixtureView({}, { kind: 'spectator' });
    expect(previewPlacement(spectator, { type: 'place-road', edge: 4 })).toBe(spectator);
  });
});
