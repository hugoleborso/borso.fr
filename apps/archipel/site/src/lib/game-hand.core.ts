import type { Action, ActionType, DevelopmentCardPlay } from '@domain/action.types';
import { type HandCardCounts, RESOURCES, type Resource } from '@domain/board/board.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { DevelopmentCardKind, Supply, TradeOffer } from '@domain/game-state.types';
import { BUILD_COSTS, type Purchase } from '@domain/rules/build-cost.core';
import { countCards } from '@domain/rules/hand.core';
import type { SeatView } from '@domain/views/seat-view.types';
import {
  type AnswerMark,
  isOfferable,
  listOfferedOfType,
  selectOwnDecision,
  selectOwnSeat,
  selectTradeMoment,
  type TradeMoment,
} from './game-screen.core';
import { isDraftStarted, readBankRate, type TradeDraft } from './trade-draft.core';
const YEAR_OF_PLENTY_PICKS = 2;

export interface HandCardState {
  readonly card: Resource;
  readonly count: number;
  readonly lifted: number;
  readonly rate: number | null;
}

export interface BuildTileState {
  readonly purchase: Purchase;
  readonly actionType: ActionType;
  readonly cost: HandCardCounts;
  readonly isAvailable: boolean;
  readonly left: number | null;
}

const PURCHASE_ACTIONS: Readonly<Record<Purchase, ActionType>> = {
  road: 'place-road',
  settlement: 'place-settlement',
  city: 'place-city',
  'development-card': 'buy-development-card',
};

const PURCHASE_ORDER: readonly Purchase[] = ['road', 'settlement', 'city', 'development-card'];

// @FollowsBlueprint core-view-projection
export function projectHandCards(view: SeatView, draft: TradeDraft): HandCardState[] {
  const hand = view.ownHand?.hand ?? {};
  return RESOURCES.map((card) => ({
    card,
    count: hand[card] ?? 0,
    lifted: draft.give[card] ?? 0,
    rate: readBankRate(card, view.legalActions),
  }));
}

function readLeft(
  supply: Supply | undefined,
  purchase: Purchase,
  deckCount: number,
): number | null {
  if (supply === undefined) return null;
  switch (purchase) {
    case 'road':
      return supply.roads;
    case 'settlement':
      return supply.settlements;
    case 'city':
      return supply.cities;
    case 'development-card':
      return deckCount;
  }
}

export function projectBuildTiles(view: SeatView): BuildTileState[] {
  const own = selectOwnSeat(view);
  const supply = view.seats.find((seat) => seat.seat === own)?.supply;
  const legalTypes = new Set(view.legalActions.map((action) => action.type));
  return PURCHASE_ORDER.map((purchase) => ({
    purchase,
    actionType: PURCHASE_ACTIONS[purchase],
    cost: BUILD_COSTS[purchase],
    isAvailable: view.phase !== 'setup' && legalTypes.has(PURCHASE_ACTIONS[purchase]),
    left: readLeft(supply, purchase, view.deckCounts.developmentCards),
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

export function countDevelopmentCardsHeld(view: SeatView): number {
  return Object.values(view.ownHand?.developmentCards ?? {}).reduce(
    (total, count) => total + count,
    0,
  );
}

const PLACEMENT_TYPES: ReadonlySet<ActionType> = new Set<ActionType>([
  'place-settlement',
  'place-road',
  'place-city',
]);

export function isPlacement(action: Action): boolean {
  return PLACEMENT_TYPES.has(action.type);
}

const NOTHING_SHOWN: ReadonlySet<ActionType> = new Set<ActionType>();

export function selectShownTypes(
  view: SeatView,
  chosenBuild: ActionType | null,
): ReadonlySet<ActionType> | null {
  if (view.phase === 'setup') return null;
  if (selectOwnDecision(view)?.kind === 'move-blocker')
    return new Set<ActionType>(['move-blocker']);
  return chosenBuild === null ? NOTHING_SHOWN : new Set<ActionType>([chosenBuild]);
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

export function previewPlacement(view: SeatView, pending: Action | null): SeatView {
  const own = selectOwnSeat(view);
  if (pending === null || own === null) return view;
  switch (pending.type) {
    case 'place-settlement':
      return hidePlacementTargets({
        ...view,
        buildings: [...view.buildings, { vertex: pending.vertex, seat: own, kind: 'settlement' }],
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
        roads: [...view.roads, { edge: pending.edge, seat: own }],
      });
    default:
      return view;
  }
}
