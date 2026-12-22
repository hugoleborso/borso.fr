import type { Action, ActionType } from '@domain/action.types';
import { makeCitiesMain, withCitiesSeat } from '@domain/cities/cities-fixture.test-utils';
import type { ProgressCardPlay } from '@domain/cities/cities.types';
import type { GameState, PendingDecision } from '@domain/game-state.types';
import { prepareAction } from '@domain/reduce.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import type { SeatView } from '@domain/views/seat-view.types';
import { readReach } from '@site/lib/board/board-targets.core';
import { projectBuildTiles } from '@site/lib/build-choices.core';
import {
  decideProgressChoice,
  projectImprovementTracks,
  projectProgressCards,
  readProgressAim,
  selectSkipDecision,
} from '@site/lib/cities-screen.core';
import { makeFixtureView } from '@site/lib/game-cache.test-utils';
import {
  findDevelopmentPlay,
  projectDevelopmentCards,
  selectShownTypes,
} from '@site/lib/game-hand.core';
import {
  readCornerAction,
  selectCornerAction,
  selectDiscardDecision,
  selectStealDecision,
} from '@site/lib/game-screen.core';
import { selectResourceDecision } from '@site/lib/resource-decision.core';
import { selectRushCorner } from '@site/lib/rush-screen.core';
import {
  composeAnswer,
  composeConfirm,
  composeOffer,
  composeWithdraw,
  findBankTrade,
} from '@site/lib/trade-draft.core';
import { describe, expect, it } from 'vitest';

type DecisionKind = PendingDecision['kind'];
type TurnActionType = Exclude<ActionType, DecisionKind>;
type ProgressPlayKind = ProgressCardPlay['kind'];
type ActionOf<Type extends string> = Extract<Action, { readonly type: Type }>;
type DecisionOf<Kind extends DecisionKind> = Extract<PendingDecision, { readonly kind: Kind }>;
type PlayOf<Kind extends ProgressPlayKind> = Extract<ProgressCardPlay, { readonly kind: Kind }>;

interface RefusedByDomain {
  readonly kind: 'refused-by-domain';
  readonly refusal: 'nothing-to-decide' | 'card-not-playable';
}

interface DecisionControl {
  readonly kind: 'control';
  readonly control: string;
  readonly shows: (view: SeatView) => boolean;
}

interface ProgressControl {
  readonly kind: 'control';
  readonly control: 'ProgressCardSheet';
}

interface ActionControl<Type extends ActionType> {
  readonly control: string;
  readonly sends: (offered: ActionOf<Type>) => Action | null;
}

const SEAT = 0;
const CITIES_STATE: GameState = makeCitiesMain(SEAT);
const NEVER_RAISED: RefusedByDomain = {
  kind: 'refused-by-domain',
  refusal: 'nothing-to-decide',
};
const UNPLAYABLE: RefusedByDomain = {
  kind: 'refused-by-domain',
  refusal: 'card-not-playable',
};
const PROGRESS_SHEET: ProgressControl = {
  kind: 'control',
  control: 'ProgressCardSheet',
};

function offering(base: SeatView, ...legalActions: Action[]): SeatView {
  return { ...base, legalActions };
}

function citiesView(change: Partial<SeatView> = {}): SeatView {
  return {
    ...buildSeatView(CITIES_STATE, { kind: 'seat', seat: SEAT }),
    ...change,
  };
}

function sendsFromBoard(offered: Action): Action | null {
  return readReach(offered).kind === 'none' ? null : offered;
}

function sendsFromCorner(offered: Action): Action | null {
  return readCornerAction(selectCornerAction(offering(makeFixtureView(), offered)));
}

function showsOnBoard(kind: DecisionKind): (view: SeatView) => boolean {
  return (view) =>
    selectShownTypes(view, null, null)?.has(kind) === true &&
    view.legalActions.every((action) => sendsFromBoard(action) !== null);
}

function sendsProgressPlay(play: ProgressCardPlay): Action | null {
  const held = citiesView({
    ownHand: {
      hand: {},
      developmentCards: {},
      developmentCardsBoughtThisTurn: {},
      progressCards: { [play.kind]: 1 },
    },
  });
  const offered: Action = { type: 'play-progress-card', card: play };
  const [card = null] = projectProgressCards(offering(held, offered));
  if (card !== null && readProgressAim(card.plays) === 'board') return sendsFromBoard(offered);
  const chosen = decideProgressChoice(card, play).play;
  return chosen === null ? null : { type: 'play-progress-card', card: chosen };
}

const DECISION_SAMPLES: { readonly [Kind in DecisionKind]: DecisionOf<Kind> } = {
  discard: { kind: 'discard', seat: SEAT, count: 1 },
  'move-blocker': { kind: 'move-blocker', seat: SEAT, blockers: ['blocker'] },
  steal: { kind: 'steal', seat: SEAT, victims: [1] },
  'choose-gold': { kind: 'choose-gold', seat: SEAT, count: 1 },
  'choose-pillaged-city': {
    kind: 'choose-pillaged-city',
    seat: SEAT,
    cities: [0],
  },
  'relocate-defender': {
    kind: 'relocate-defender',
    seat: SEAT,
    from: 0,
    level: 'basic',
  },
  'discard-progress-card': { kind: 'discard-progress-card', seat: SEAT },
  'choose-aqueduct-resource': {
    kind: 'choose-aqueduct-resource',
    seat: SEAT,
  },
  'choose-progress-reward': { kind: 'choose-progress-reward', seat: SEAT },
  'give-commodity': { kind: 'give-commodity', seat: SEAT, to: 1 },
  'give-cards': { kind: 'give-cards', seat: SEAT, to: 1, count: 1 },
  'take-cards': { kind: 'take-cards', seat: SEAT, from: 1, count: 1 },
  'take-progress-card': { kind: 'take-progress-card', seat: SEAT, from: 1 },
  'remove-defender': { kind: 'remove-defender', seat: SEAT, for: 1 },
  'place-deserted-defender': {
    kind: 'place-deserted-defender',
    seat: SEAT,
    level: 'basic',
  },
};

const ANSWER_SAMPLES: { readonly [Kind in DecisionKind]: ActionOf<Kind> } = {
  discard: { type: 'discard', cards: { wood: 1 } },
  'move-blocker': { type: 'move-blocker', blocker: 'blocker', tile: 1 },
  steal: { type: 'steal', victim: 1 },
  'choose-gold': { type: 'choose-gold', resources: { wood: 1 } },
  'choose-pillaged-city': { type: 'choose-pillaged-city', vertex: 0 },
  'relocate-defender': { type: 'relocate-defender', to: 1 },
  'discard-progress-card': { type: 'discard-progress-card', card: 'spy' },
  'choose-aqueduct-resource': {
    type: 'choose-aqueduct-resource',
    resource: 'wood',
  },
  'choose-progress-reward': {
    type: 'choose-progress-reward',
    track: 'science',
  },
  'give-commodity': { type: 'give-commodity', commodity: 'paper' },
  'give-cards': { type: 'give-cards', cards: { wood: 1 } },
  'take-cards': { type: 'take-cards', cards: { wood: 1 } },
  'take-progress-card': { type: 'take-progress-card', card: 'spy' },
  'remove-defender': { type: 'remove-defender', vertex: 0 },
  'place-deserted-defender': { type: 'place-deserted-defender', vertex: 0 },
};

const DECISION_CONTROLS: Readonly<Record<DecisionKind, DecisionControl | RefusedByDomain>> = {
  discard: {
    kind: 'control',
    control: 'DiscardSheet',
    shows: (view) => selectDiscardDecision(view) !== null,
  },
  steal: {
    kind: 'control',
    control: 'StealSheet',
    shows: (view) => selectStealDecision(view) !== null,
  },
  'choose-gold': {
    kind: 'control',
    control: 'ResourcePickSheet',
    shows: (view) => selectResourceDecision(view)?.kind === 'choose-gold',
  },
  'choose-aqueduct-resource': {
    kind: 'control',
    control: 'ResourcePickSheet',
    shows: (view) => selectResourceDecision(view)?.kind === 'choose-aqueduct-resource',
  },
  'move-blocker': {
    kind: 'control',
    control: 'Board',
    shows: showsOnBoard('move-blocker'),
  },
  'choose-pillaged-city': {
    kind: 'control',
    control: 'Board',
    shows: showsOnBoard('choose-pillaged-city'),
  },
  'relocate-defender': {
    kind: 'control',
    control: 'Board, and GameDock for the skip',
    shows: (view) =>
      showsOnBoard('relocate-defender')(view) &&
      selectSkipDecision(offering(view, { type: 'relocate-defender', to: null })) !== null,
  },
  'discard-progress-card': NEVER_RAISED,
  'choose-progress-reward': NEVER_RAISED,
  'give-commodity': NEVER_RAISED,
  'give-cards': NEVER_RAISED,
  'take-cards': NEVER_RAISED,
  'take-progress-card': NEVER_RAISED,
  'remove-defender': NEVER_RAISED,
  'place-deserted-defender': NEVER_RAISED,
};

const RUSH_LIVE: Partial<SeatView> = {
  phase: 'rush-live',
  rush: {
    interval: 1,
    clock: { kind: 'running', nextRollAt: '2026-12-21T00:00:00.000Z' },
    votedDone: [],
    nextBlockerMover: SEAT,
  },
};

const TURN_ACTION_CONTROLS: {
  readonly [Type in TurnActionType]: ActionControl<Type>;
} = {
  'place-settlement': { control: 'Board', sends: sendsFromBoard },
  'place-road': { control: 'Board', sends: sendsFromBoard },
  'place-city': { control: 'Board', sends: sendsFromBoard },
  'place-ship': { control: 'Board', sends: sendsFromBoard },
  'move-ship': { control: 'Board', sends: sendsFromBoard },
  'build-city-wall': { control: 'Board', sends: sendsFromBoard },
  'build-defender': { control: 'Board', sends: sendsFromBoard },
  'activate-defender': { control: 'Board', sends: sendsFromBoard },
  'promote-defender': { control: 'Board', sends: sendsFromBoard },
  'move-defender': { control: 'Board', sends: sendsFromBoard },
  'displace-defender': { control: 'Board', sends: sendsFromBoard },
  'chase-blocker': { control: 'Board', sends: sendsFromBoard },
  roll: { control: 'BoardStage corner', sends: sendsFromCorner },
  'end-turn': { control: 'BoardStage corner', sends: sendsFromCorner },
  'pass-build-window': { control: 'BoardStage corner', sends: sendsFromCorner },
  'vote-done': {
    control: 'BoardStage corner',
    sends: (offered) => {
      const corner = selectRushCorner(offering(makeFixtureView(RUSH_LIVE), offered));
      return corner === null ? null : readCornerAction(corner);
    },
  },
  'buy-development-card': {
    control: 'BuildTile',
    sends: (offered) => {
      const tiles = projectBuildTiles(offering(makeFixtureView({ phase: 'main' }), offered));
      const tile = tiles.find((entry) => entry.choice === 'development-card');
      return tile?.isAvailable === true ? { type: 'buy-development-card' } : null;
    },
  },
  'play-development-card': {
    control: 'DevelopmentCardSheet',
    sends: (offered) => {
      const cards = projectDevelopmentCards(offering(makeFixtureView(), offered));
      const card = cards.find((entry) => entry.kind === offered.card.kind);
      const picked = 'resources' in offered.card ? [...offered.card.resources] : [];
      const play = findDevelopmentPlay(card?.plays ?? [], picked);
      return play === null ? null : { type: 'play-development-card', card: play };
    },
  },
  'offer-trade': {
    control: 'GameBottomRow',
    sends: (offered) =>
      composeOffer({ give: offered.give, receive: offered.receive }, offered.recipients),
  },
  'answer-trade': {
    control: 'GameDock and RushOfferBar',
    sends: (offered) =>
      offered.answer.kind === 'counter' ? null : composeAnswer(offered.offer, offered.answer.kind),
  },
  'confirm-trade': {
    control: 'GameBottomRow',
    sends: (offered) => composeConfirm(offered.offer, offered.partner),
  },
  'withdraw-trade': {
    control: 'GameBottomRow',
    sends: (offered) => composeWithdraw(offered.offer),
  },
  'trade-with-bank': {
    control: 'GameBottomRow',
    sends: (offered) => findBankTrade({ give: offered.give, receive: offered.receive }, [offered]),
  },
  'improve-city': {
    control: 'ImprovementRow',
    sends: (offered) => {
      const tracks = projectImprovementTracks(offering(citiesView(), offered));
      return tracks.find((track) => track.track === offered.track)?.improve ?? null;
    },
  },
  'play-progress-card': {
    control: 'ProgressCardSheet',
    sends: (offered) => sendsProgressPlay(offered.card),
  },
};

const TURN_ACTION_SAMPLES: {
  readonly [Type in TurnActionType]: ActionOf<Type>;
} = {
  'place-settlement': { type: 'place-settlement', vertex: 0 },
  'place-road': { type: 'place-road', edge: 0 },
  'place-city': { type: 'place-city', vertex: 0 },
  'place-ship': { type: 'place-ship', edge: 0 },
  'move-ship': { type: 'move-ship', from: 0, to: 1 },
  'build-city-wall': { type: 'build-city-wall', vertex: 0 },
  'build-defender': { type: 'build-defender', vertex: 0 },
  'activate-defender': { type: 'activate-defender', vertex: 0 },
  'promote-defender': { type: 'promote-defender', vertex: 0 },
  'move-defender': { type: 'move-defender', from: 0, to: 1 },
  'displace-defender': { type: 'displace-defender', from: 0, to: 1 },
  'chase-blocker': { type: 'chase-blocker', defender: 0 },
  roll: { type: 'roll' },
  'end-turn': { type: 'end-turn' },
  'pass-build-window': { type: 'pass-build-window' },
  'vote-done': { type: 'vote-done' },
  'buy-development-card': { type: 'buy-development-card' },
  'play-development-card': {
    type: 'play-development-card',
    card: { kind: 'year-of-plenty', resources: ['wood', 'ore'] },
  },
  'offer-trade': {
    type: 'offer-trade',
    give: { wood: 1 },
    receive: { ore: 1 },
    recipients: [1],
  },
  'answer-trade': {
    type: 'answer-trade',
    offer: 1,
    answer: { kind: 'accept' },
  },
  'confirm-trade': { type: 'confirm-trade', offer: 1, partner: 1 },
  'withdraw-trade': { type: 'withdraw-trade', offer: 1 },
  'trade-with-bank': {
    type: 'trade-with-bank',
    give: { wood: 4 },
    receive: { ore: 1 },
  },
  'improve-city': { type: 'improve-city', track: 'trade' },
  'play-progress-card': {
    type: 'play-progress-card',
    card: { kind: 'double-wheat' },
  },
};

const PROGRESS_SAMPLES: { readonly [Kind in ProgressPlayKind]: PlayOf<Kind> } = {
  'choose-dice': { kind: 'choose-dice', dice: [1, 2] },
  'swap-number-tokens': { kind: 'swap-number-tokens', tiles: [0, 1] },
  'cheaper-improvement': { kind: 'cheaper-improvement', track: 'science' },
  'free-city-wall': { kind: 'free-city-wall', vertex: 0 },
  'double-wheat': { kind: 'double-wheat' },
  'cheaper-city': { kind: 'cheaper-city', vertex: 0 },
  'double-ore': { kind: 'double-ore' },
  'free-roads': { kind: 'free-roads' },
  'free-promotions': { kind: 'free-promotions', defenders: [0] },
  'forced-exchange': { kind: 'forced-exchange' },
  'take-from-leader': { kind: 'take-from-leader', victim: 1 },
  'place-merchant': { kind: 'place-merchant', tile: 0 },
  'cheap-trades': { kind: 'cheap-trades', card: 'wood' },
  'resource-levy': { kind: 'resource-levy', resource: 'wood' },
  'commodity-levy': { kind: 'commodity-levy', commodity: 'paper' },
  'blocker-sweep': { kind: 'blocker-sweep', tile: 0 },
  'desert-defender': { kind: 'desert-defender', victim: 1 },
  'remove-road': { kind: 'remove-road', edge: 0 },
  'displace-defender': { kind: 'displace-defender', defender: 0 },
  sabotage: { kind: 'sabotage' },
  spy: { kind: 'spy', victim: 1 },
  'activate-all-defenders': { kind: 'activate-all-defenders' },
  'collect-gifts': { kind: 'collect-gifts' },
};

const PROGRESS_CONTROLS: Readonly<Record<ProgressPlayKind, ProgressControl | RefusedByDomain>> = {
  'free-city-wall': PROGRESS_SHEET,
  'double-wheat': PROGRESS_SHEET,
  'double-ore': PROGRESS_SHEET,
  'free-roads': PROGRESS_SHEET,
  'resource-levy': PROGRESS_SHEET,
  'commodity-levy': PROGRESS_SHEET,
  'blocker-sweep': PROGRESS_SHEET,
  'activate-all-defenders': PROGRESS_SHEET,
  'choose-dice': UNPLAYABLE,
  'swap-number-tokens': UNPLAYABLE,
  'cheaper-improvement': UNPLAYABLE,
  'cheaper-city': UNPLAYABLE,
  'free-promotions': UNPLAYABLE,
  'forced-exchange': UNPLAYABLE,
  'take-from-leader': UNPLAYABLE,
  'place-merchant': UNPLAYABLE,
  'cheap-trades': UNPLAYABLE,
  'desert-defender': UNPLAYABLE,
  'remove-road': UNPLAYABLE,
  'displace-defender': UNPLAYABLE,
  sabotage: UNPLAYABLE,
  spy: UNPLAYABLE,
  'collect-gifts': UNPLAYABLE,
};

function requireControl<Control extends { readonly kind: 'control' }>(
  entry: Control | RefusedByDomain,
): Control {
  if (entry.kind === 'refused-by-domain') throw new Error('the domain refuses this one');
  return entry;
}

function requireRefusal(entry: { readonly kind: 'control' } | RefusedByDomain): RefusedByDomain {
  if (entry.kind === 'control') throw new Error('a control answers this one');
  return entry;
}

function keysOf<Key extends string>(table: Readonly<Record<Key, unknown>>): Key[] {
  return Object.keys(table).filter((key): key is Key => Object.hasOwn(table, key));
}

function listWhere<Key extends string>(
  table: Readonly<Record<Key, { readonly kind: string }>>,
  kind: 'control' | 'refused-by-domain',
): Key[] {
  return keysOf(table).filter((key) => table[key].kind === kind);
}

// eslint-disable-next-line typescript/no-unnecessary-type-parameters -- Type ties the two lookups below to one action type, which a plain TurnActionType parameter loses.
function sendSample<Type extends TurnActionType>(type: Type): Action | null {
  const control: ActionControl<Type> = TURN_ACTION_CONTROLS[type];
  return control.sends(TURN_ACTION_SAMPLES[type]);
}

function waitingOn(decision: PendingDecision): GameState {
  return { ...CITIES_STATE, phase: 'awaiting-decisions', pending: [decision] };
}

// @FollowsBlueprint test-exhaustive-domain
describe('the controls of a human seat', () => {
  it.each(listWhere(DECISION_CONTROLS, 'control'))(
    'shows a control for the "%s" decision',
    (kind) => {
      const control = requireControl(DECISION_CONTROLS[kind]);
      const waiting = citiesView({
        phase: 'awaiting-decisions',
        pending: [DECISION_SAMPLES[kind]],
      });
      expect(control.shows(offering(waiting, ANSWER_SAMPLES[kind]))).toBe(true);
    },
  );

  it.each(listWhere(DECISION_CONTROLS, 'refused-by-domain'))(
    'needs no control for the "%s" decision, whose answer the domain refuses even while it waits',
    (kind) => {
      const { refusal } = requireRefusal(DECISION_CONTROLS[kind]);
      const play = prepareAction(waitingOn(DECISION_SAMPLES[kind]), SEAT, ANSWER_SAMPLES[kind]);
      expect(play.refusal).toBe(refusal);
    },
  );

  it.each(keysOf(TURN_ACTION_CONTROLS))('sends the "%s" action from a control', (type) => {
    expect(sendSample(type)).toEqual(TURN_ACTION_SAMPLES[type]);
  });

  it.each(listWhere(PROGRESS_CONTROLS, 'control'))(
    'plays the "%s" progress card from its sheet',
    (kind) => {
      requireControl(PROGRESS_CONTROLS[kind]);
      const play = PROGRESS_SAMPLES[kind];
      expect(sendsProgressPlay(play)).toEqual({
        type: 'play-progress-card',
        card: play,
      });
    },
  );

  it.each(listWhere(PROGRESS_CONTROLS, 'refused-by-domain'))(
    'needs no control for the "%s" progress card, which the domain refuses to play',
    (kind) => {
      const { refusal } = requireRefusal(PROGRESS_CONTROLS[kind]);
      const holding = withCitiesSeat(CITIES_STATE, SEAT, {
        progressCards: { [kind]: 1 },
      });
      const action: Action = {
        type: 'play-progress-card',
        card: PROGRESS_SAMPLES[kind],
      };
      expect(prepareAction(holding, SEAT, action).refusal).toBe(refusal);
    },
  );
});
