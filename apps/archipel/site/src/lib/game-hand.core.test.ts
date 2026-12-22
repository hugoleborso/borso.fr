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
  addPickedResource,
  canLiftHandCards,
  countResourcesToPick,
  findDevelopmentPlay,
  isPlacement,
  previewPlacement,
  projectDevelopmentCards,
  projectHandCards,
  projectOfferAnswers,
  selectBottomMode,
  selectCardConcept,
  selectHandStack,
  selectDockMode,
  selectRemainingCount,
  selectSetupStepState,
  selectShownTypes,
} from './game-hand.core';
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

describe('projectDevelopmentCards', () => {
  it('lists each card kind with its count and its legal plays', () => {
    const view = withHand(
      { developmentCards: { knight: 2, monopoly: 1 } },
      { legalActions: [{ type: 'play-development-card', card: { kind: 'knight' } }] },
    );
    const [knight, roads, plenty, monopoly] = projectDevelopmentCards(view);
    expect(knight).toEqual({ kind: 'knight', count: 2, plays: [{ kind: 'knight' }] });
    expect(roads?.count).toBe(0);
    expect(plenty?.plays).toEqual([]);
    expect(monopoly).toEqual({ kind: 'monopoly', count: 1, plays: [] });
    expect(projectDevelopmentCards(makeFixtureView({ ownHand: null }))[0]?.count).toBe(0);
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

describe('isPlacement', () => {
  it('is true for an action that puts a piece on the board', () => {
    expect(isPlacement({ type: 'place-road', edge: 11 })).toBe(true);
    expect(isPlacement({ type: 'roll' })).toBe(false);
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

  it('shows the chosen build only', () => {
    const view = makeFixtureView({ phase: 'main', setup: null, pending: [] });
    expect([...(selectShownTypes(view, 'city', null) ?? [])]).toEqual(['place-city']);
    expect([...(selectShownTypes(view, 'ship', null) ?? [])]).toEqual(['place-ship', 'move-ship']);
    expect(selectShownTypes(view, null, null)?.size).toBe(0);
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
    expect(selectShownTypes(elsewhere, null, null)?.size).toBe(0);
  });
});

describe('findDevelopmentPlay', () => {
  const plays = [
    { kind: 'monopoly', resource: 'ore' },
    { kind: 'year-of-plenty', resources: ['wood', 'ore'] },
  ] as const;

  it('needs the picked resources of a monopoly or a year of plenty', () => {
    expect(findDevelopmentPlay(plays, ['ore'])).toEqual(plays[0]);
    expect(findDevelopmentPlay(plays, ['wood'])).toBeNull();
    expect(findDevelopmentPlay(plays, ['ore', 'wood'])).toEqual(plays[1]);
    expect(findDevelopmentPlay(plays, ['ore', 'brick'])).toBeNull();
  });

  it('plays a knight or road building straight away', () => {
    expect(findDevelopmentPlay([{ kind: 'knight' }], [])).toEqual({ kind: 'knight' });
    expect(findDevelopmentPlay([{ kind: 'road-building' }], [])).toEqual({ kind: 'road-building' });
  });
});

describe('countResourcesToPick', () => {
  it('asks one resource for a monopoly, two for a year of plenty, none otherwise', () => {
    expect(countResourcesToPick('monopoly')).toBe(1);
    expect(countResourcesToPick('year-of-plenty')).toBe(2);
    expect(countResourcesToPick('knight')).toBe(0);
  });
});

describe('addPickedResource', () => {
  it('adds a pick, and drops the oldest once enough are picked', () => {
    expect(addPickedResource(['wood'], 'ore', 2)).toEqual(['wood', 'ore']);
    expect(addPickedResource(['wood', 'ore'], 'brick', 2)).toEqual(['ore', 'brick']);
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
  it('keeps the trade modes and picks setup or build otherwise', () => {
    expect(selectBottomMode('own-offer', true)).toBe('own-offer');
    expect(selectBottomMode('counter', false)).toBe('counter');
    expect(selectBottomMode('draft', false)).toBe('draft');
    expect(selectBottomMode('log', true)).toBe('setup');
    expect(selectBottomMode('confirm', false)).toBe('build');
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
      { seat: 1, mark: 'accept', canConfirm: true, countered: null },
      { seat: 2, mark: 'refuse', canConfirm: false, countered: null },
      { seat: 3, mark: 'counter', canConfirm: true, countered: { given: 2, received: 1 } },
      { seat: 4, mark: 'waiting', canConfirm: false, countered: null },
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

describe('previewPlacement', () => {
  const view = makeFixtureView({
    buildings: [{ vertex: 3, seat: 0, kind: 'settlement' }],
    roads: [],
  });

  it('draws the piece waiting for confirmation and hides the other targets', () => {
    const settled = previewPlacement(view, { type: 'place-settlement', vertex: 9 });
    expect(settled.buildings).toContainEqual({ vertex: 9, seat: 0, kind: 'settlement' });
    expect([settled.legalActions, settled.harvestHints]).toEqual([[], []]);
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
    const plain = makeFixtureView({ harvestHints: [{ vertex: 1, score: 3, isBest: true }] });
    for (const pending of [
      { type: 'place-ship', edge: 7 },
      { type: 'build-city-wall', vertex: 3 },
      { type: 'build-defender', vertex: 4 },
    ] as const) {
      const previewed = previewPlacement(plain, pending);
      expect([previewed.sea, previewed.cities, previewed.harvestHints]).toStrictEqual([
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
