import type { TradeOffer } from '@domain/game-state.types';
import type { OwnHand, SeatView } from '@domain/views/seat-view.types';
import { describe, expect, it } from 'vitest';
import { makeFixtureView } from './game-cache.test-utils';
import {
  addPickedResource,
  canLiftHandCards,
  countDevelopmentCardsHeld,
  countResourcesToPick,
  findDevelopmentPlay,
  isPlacement,
  previewPlacement,
  projectBuildTiles,
  projectDevelopmentCards,
  projectHandCards,
  projectOfferAnswers,
  selectBottomMode,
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
  progressCards: null,
};
const STARTED = { give: { wood: 1 }, receive: {} };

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

// @FollowsBlueprint test-pure-unit
describe('projectHandCards', () => {
  it('shows each resource with its count, what is lifted and the bank rate', () => {
    const view = withHand(
      { hand: { wood: 3 } },
      { legalActions: [{ type: 'trade-with-bank', give: { wood: 4 }, receive: { ore: 1 } }] },
    );
    const [wood, brick] = projectHandCards(view, { give: { wood: 1 }, receive: {} });
    expect(wood).toEqual({ card: 'wood', count: 3, lifted: 1, rate: 4 });
    expect(brick).toEqual({ card: 'brick', count: 0, lifted: 0, rate: null });
  });

  it('shows an empty hand to a spectator', () => {
    expect(
      projectHandCards(makeFixtureView({ ownHand: null }), EMPTY_DRAFT).every(
        (card) => card.count === 0,
      ),
    ).toBe(true);
  });
});

describe('projectBuildTiles', () => {
  it('offers the purchases the server lists, with what is left', () => {
    const view = makeFixtureView({
      phase: 'main',
      setup: null,
      turn: TURN,
      legalActions: [{ type: 'buy-development-card' }],
    });
    const tiles = projectBuildTiles(view);
    expect(tiles.map((tile) => [tile.purchase, tile.isAvailable])).toEqual([
      ['road', false],
      ['settlement', false],
      ['city', false],
      ['development-card', true],
    ]);
    const supply = view.seats[0]?.supply;
    expect(tiles.map((tile) => tile.left)).toEqual([
      supply?.roads,
      supply?.settlements,
      supply?.cities,
      view.deckCounts.developmentCards,
    ]);
  });

  it('offers nothing during setup and no supply to a spectator', () => {
    const view = makeFixtureView({}, { kind: 'spectator' });
    const tiles = projectBuildTiles(view);
    expect(tiles.some((tile) => tile.isAvailable)).toBe(false);
    expect(tiles.slice(0, 3).map((tile) => tile.left)).toEqual([null, null, null]);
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

describe('countDevelopmentCardsHeld', () => {
  it('adds every development card in hand', () => {
    expect(
      countDevelopmentCardsHeld(withHand({ developmentCards: { knight: 2, 'victory-point': 1 } })),
    ).toBe(3);
    expect(countDevelopmentCardsHeld(makeFixtureView({ ownHand: null }))).toBe(0);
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
    expect(selectShownTypes(makeFixtureView(), 'place-road')).toBeNull();
  });

  it('shows the blocker tiles while the own blocker has to move', () => {
    const view = makeFixtureView({
      phase: 'main',
      setup: null,
      pending: [{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }],
    });
    expect([...(selectShownTypes(view, null) ?? [])]).toEqual(['move-blocker']);
  });

  it('shows the chosen build only', () => {
    const view = makeFixtureView({ phase: 'main', setup: null, pending: [] });
    expect([...(selectShownTypes(view, 'place-city') ?? [])]).toEqual(['place-city']);
    expect(selectShownTypes(view, null)?.size).toBe(0);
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

  it('turns the settlement under a city into that city', () => {
    const withExtra = makeFixtureView({
      buildings: [...view.buildings, { vertex: 5, seat: 1, kind: 'settlement' }],
    });
    expect(previewPlacement(withExtra, { type: 'place-city', vertex: 3 }).buildings).toEqual([
      { vertex: 3, seat: 0, kind: 'city' },
      { vertex: 5, seat: 1, kind: 'settlement' },
    ]);
  });

  it('leaves the view alone without a placement or a seat', () => {
    expect(previewPlacement(view, null)).toBe(view);
    expect(previewPlacement(view, { type: 'roll' })).toBe(view);
    const spectator = makeFixtureView({}, { kind: 'spectator' });
    expect(previewPlacement(spectator, { type: 'place-road', edge: 4 })).toBe(spectator);
  });
});

describe('projectBuildTiles during setup', () => {
  it('offers no build while the opening placements run', () => {
    expect(projectBuildTiles(makeFixtureView()).some((tile) => tile.isAvailable)).toBe(false);
  });
});
