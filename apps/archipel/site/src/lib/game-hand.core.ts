import type { Action, ActionType, DevelopmentCardPlay } from '@domain/action.types';
import { type HandCard, RESOURCES, type Resource } from '@domain/board/board.types';
import type { ProgressCardKind } from '@domain/cities/cities.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { DevelopmentCardKind, PendingDecision, TradeOffer } from '@domain/game-state.types';
import { countCards, HAND_CARDS } from '@domain/rules/hand.core';
import { computeTradeRates } from '@domain/rules/trade-rate.core';
import type { SeatView } from '@domain/views/seat-view.types';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import {
  type AnswerMark,
  isOfferable,
  listOfferedOfType,
  selectOwnSeat,
  selectTradeMoment,
  type TradeMoment,
} from './game-screen.core';
import { BUILD_ACTIONS, type BuildChoice } from './build-choices.core';
import { isDraftStarted, type TradeDraft } from './trade-draft.core';
const YEAR_OF_PLENTY_PICKS = 2;

export interface HandCardState {
  readonly card: HandCard;
  readonly count: number;
  readonly lifted: number;
  readonly rate: number | null;
}

const CARD_CONCEPTS: Readonly<Record<HandCard, IconConcept>> = {
  wood: 'resource.wood',
  brick: 'resource.brick',
  wheat: 'resource.wheat',
  wool: 'resource.wool',
  ore: 'resource.ore',
  paper: 'commodity.paper',
  cloth: 'commodity.cloth',
  coin: 'commodity.coin',
};

// @FollowsBlueprint core-view-projection
export function selectCardConcept(card: HandCard): IconConcept {
  return CARD_CONCEPTS[card];
}

function readOwnTurnRates(view: SeatView): Readonly<Record<HandCard, number>> | null {
  const own = selectOwnSeat(view);
  // Stryker disable next-line ConditionalExpression: equivalent, a spectator is never on its own turn, so its rates stay null either way.
  if (own === null) return null;
  const isOwnTurn = isOfferable(view) || view.turn?.seat === own;
  return isOwnTurn ? computeTradeRates(view, own) : null;
}

function countOffered(view: SeatView, card: HandCard): number {
  return view.trades
    .filter((offer) => offer.from === selectOwnSeat(view))
    .reduce((total, offer) => total + (offer.give[card] ?? 0), 0);
}

export function projectHandCards(view: SeatView, draft: TradeDraft): HandCardState[] {
  const hand = view.ownHand?.hand ?? {};
  const cards = view.cities === null ? RESOURCES : HAND_CARDS;
  const rates = readOwnTurnRates(view);
  return cards.map((card) => ({
    card,
    count: Math.max(0, (hand[card] ?? 0) - countOffered(view, card)),
    lifted: draft.give[card] ?? 0,
    rate: rates?.[card] ?? null,
  }));
}

export interface DevelopmentCardState {
  readonly kind: DevelopmentCardKind;
  readonly count: number;
  readonly plays: readonly DevelopmentCardPlay[];
}

const DEVELOPMENT_CARD_ORDER: readonly DevelopmentCardKind[] = [
  'knight',
  'road-building',
  'year-of-plenty',
  'monopoly',
  'victory-point',
];

export function projectDevelopmentCards(view: SeatView): DevelopmentCardState[] {
  const cards = view.ownHand?.developmentCards ?? {};
  const plays = listOfferedOfType(view, 'play-development-card').map((action) => action.card);
  return DEVELOPMENT_CARD_ORDER.map((kind) => ({
    kind,
    count: cards[kind] ?? 0,
    plays: plays.filter((play) => play.kind === kind),
  }));
}

export interface CardStack {
  readonly kind: 'development' | 'progress';
  readonly count: number;
}

const sumCounts = (counts: Partial<Record<string, number>>): number =>
  Object.values(counts).reduce<number>((total, count) => total + (count ?? 0), 0);

export function selectHandStack(view: SeatView): CardStack {
  return view.cities === null
    ? { kind: 'development', count: sumCounts(view.ownHand?.developmentCards ?? {}) }
    : { kind: 'progress', count: sumCounts(view.ownHand?.progressCards ?? {}) };
}

const PLACEMENT_TYPES: ReadonlySet<ActionType> = new Set<ActionType>([
  'place-settlement',
  'place-road',
  'place-city',
  'place-ship',
  'build-city-wall',
  'build-defender',
]);

export function isPlacement(action: Action): boolean {
  return PLACEMENT_TYPES.has(action.type);
}

const NOTHING_SHOWN: ReadonlySet<ActionType> = new Set<ActionType>();

const BOARD_DECISIONS: ReadonlySet<ActionType> = new Set<ActionType>([
  'move-blocker',
  'choose-pillaged-city',
  'relocate-defender',
  'remove-defender',
  'place-deserted-defender',
]);

function readBoardDecision(decision: PendingDecision): ActionType | null {
  return BOARD_DECISIONS.has(decision.kind) ? decision.kind : null;
}

function selectBoardDecision(view: SeatView): ActionType | null {
  const own = selectOwnSeat(view);
  const owned = view.pending.filter((pending) => 'seat' in pending && pending.seat === own);
  return owned.map(readBoardDecision).find((type) => type !== null) ?? null;
}

export function selectShownTypes(
  view: SeatView,
  chosenBuild: BuildChoice | null,
  aimedCard: ProgressCardKind | null,
): ReadonlySet<ActionType> | null {
  if (view.phase === 'setup') return null;
  const decision = selectBoardDecision(view);
  if (decision !== null) return new Set<ActionType>([decision]);
  if (aimedCard !== null) return new Set<ActionType>(['play-progress-card']);
  // Stryker disable next-line ConditionalExpression: equivalent mutant, a missing build reads no action list and builds the same empty set.
  return chosenBuild === null ? NOTHING_SHOWN : new Set<ActionType>(BUILD_ACTIONS[chosenBuild]);
}

export function findDevelopmentPlay(
  plays: readonly DevelopmentCardPlay[],
  picked: readonly Resource[],
): DevelopmentCardPlay | null {
  return (
    plays.find((play) => {
      switch (play.kind) {
        case 'knight':
        case 'road-building':
          return true;
        case 'monopoly':
          return picked.length === 1 && play.resource === picked[0];
        case 'year-of-plenty':
          return play.resources.toSorted().join() === picked.toSorted().join();
      }
    }) ?? null
  );
}

export function countResourcesToPick(kind: DevelopmentCardKind): number {
  switch (kind) {
    case 'monopoly':
      return 1;
    case 'year-of-plenty':
      return YEAR_OF_PLENTY_PICKS;
    default:
      return 0;
  }
}

export function addPickedResource(
  picked: readonly Resource[],
  resource: Resource,
  toPick: number,
): readonly Resource[] {
  return picked.length >= toPick ? [...picked.slice(1), resource] : [...picked, resource];
}

export type DockMode = 'confirm' | 'own-offer' | 'incoming-offer' | 'counter' | 'draft' | 'log';

export function selectDockMode(
  trade: TradeMoment,
  draft: TradeDraft,
  hasPending: boolean,
): DockMode {
  if (hasPending) return 'confirm';
  if (trade.kind === 'own-offer') return 'own-offer';
  const isDrafting = isDraftStarted(draft);
  if (trade.kind === 'incoming-offer') return isDrafting ? 'counter' : 'incoming-offer';
  return isDrafting ? 'draft' : 'log';
}

export type BottomMode = 'own-offer' | 'counter' | 'draft' | 'setup' | 'build';

export function selectBottomMode(dock: DockMode, isSetup: boolean): BottomMode {
  if (dock === 'own-offer' || dock === 'counter' || dock === 'draft') return dock;
  return isSetup ? 'setup' : 'build';
}

export function canLiftHandCards(view: SeatView): boolean {
  return selectTradeMoment(view).kind === 'incoming-offer' || isOfferable(view);
}

export interface OfferAnswerState {
  readonly seat: SeatIndex;
  readonly mark: AnswerMark;
  readonly canConfirm: boolean;
  readonly countered: { readonly given: number; readonly received: number } | null;
}

export function projectOfferAnswers(offer: TradeOffer): OfferAnswerState[] {
  return offer.recipients.map((seat) => {
    const answer = offer.answers.find((entry) => entry.seat === seat)?.answer ?? null;
    return {
      seat,
      mark: answer?.kind ?? 'waiting',
      canConfirm: answer !== null && answer.kind !== 'refuse',
      countered:
        answer?.kind === 'counter'
          ? { given: countCards(answer.give), received: countCards(answer.receive) }
          : null,
    };
  });
}

export type SetupStepState = 'done' | 'current' | 'next';

export function selectSetupStepState(index: number, current: number): SetupStepState {
  if (index < current) return 'done';
  return index === current ? 'current' : 'next';
}

export function selectRemainingCount(count: number, lifted: number): number {
  return Math.max(0, count - lifted);
}

function hidePlacementTargets(view: SeatView): SeatView {
  return { ...view, legalActions: [], harvestHints: [] };
}

function appendUnlessTaken<Occupant>(
  occupants: readonly Occupant[],
  occupant: Occupant,
  spotOf: (current: Occupant) => number,
): readonly Occupant[] {
  return occupants.some((current) => spotOf(current) === spotOf(occupant))
    ? occupants
    : [...occupants, occupant];
}

const vertexOf = (occupant: { readonly vertex: number }): number => occupant.vertex;
const edgeOf = (occupant: { readonly edge: number }): number => occupant.edge;

export function previewPlacement(view: SeatView, pending: Action | null): SeatView {
  const own = selectOwnSeat(view);
  if (pending === null || own === null) return view;
  switch (pending.type) {
    case 'place-settlement':
      return hidePlacementTargets({
        ...view,
        buildings: appendUnlessTaken(
          view.buildings,
          { vertex: pending.vertex, seat: own, kind: 'settlement' },
          vertexOf,
        ),
      });
    case 'place-city':
      return hidePlacementTargets({
        ...view,
        buildings: view.buildings.map((building) =>
          building.vertex === pending.vertex ? { ...building, kind: 'city' } : building,
        ),
      });
    case 'place-road':
      return hidePlacementTargets({
        ...view,
        roads: appendUnlessTaken(view.roads, { edge: pending.edge, seat: own }, edgeOf),
      });
    case 'place-ship':
      return hidePlacementTargets(
        view.sea === null
          ? view
          : {
              ...view,
              sea: {
                ...view.sea,
                ships: appendUnlessTaken(view.sea.ships, { edge: pending.edge, seat: own }, edgeOf),
              },
            },
      );
    case 'build-city-wall':
      return hidePlacementTargets(
        view.cities === null
          ? view
          : {
              ...view,
              cities: { ...view.cities, cityWalls: [...view.cities.cityWalls, pending.vertex] },
            },
      );
    case 'build-defender':
      return hidePlacementTargets(
        view.cities === null
          ? view
          : {
              ...view,
              cities: {
                ...view.cities,
                defenders: appendUnlessTaken(
                  view.cities.defenders,
                  {
                    vertex: pending.vertex,
                    seat: own,
                    level: 'basic',
                    isActive: false,
                    hasActedThisTurn: false,
                  },
                  vertexOf,
                ),
              },
            },
      );
    default:
      return view;
  }
}
