import type { Action, ActionType } from '@domain/action.types';
import { type HandCard, RESOURCES } from '@domain/board/board.types';
import type { ProgressCardKind } from '@domain/cities/cities.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { PendingDecision, TradeOffer } from '@domain/game-state.types';
import { HAND_CARDS } from '@domain/rules/hand.core';
import type { TradeTerms } from '@domain/rules/trade.core';
import { computeTradeRates } from '@domain/rules/trade-rate.core';
import type { SeatView } from '@domain/views/seat-view.types';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import {
  type AnswerMark,
  isOfferable,
  selectOwnSeat,
  selectTradeMoment,
  type TradeMoment,
} from './game-screen.core';
import { PLACEMENT_TYPES, type PressManner } from './board/board-targets.core';
import { BUILD_ACTIONS, type BuildChoice } from './build-choices.core';
import { readAnswer, readCounterForProposer } from './trade-answers.core';
import {
  isDraftStarted,
  readBankRate,
  type TradeDraft,
  type TrayCardState,
} from './trade-draft.core';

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

export type GivenPress = 'drop' | 'lift';

export function selectGivenPress(
  { card, isHeld }: TrayCardState,
  hand: readonly HandCardState[],
): GivenPress | null {
  if (isHeld) return 'drop';
  const canLift = hand.some((held) => held.card === card && held.count > 0);
  return canLift ? 'lift' : null;
}

export function selectBankRate(
  hand: readonly HandCardState[],
  bankTrade: Action | null,
): number | null {
  if (bankTrade !== null) return readBankRate(bankTrade);
  const [given, ...others] = hand.filter(({ lifted }) => lifted > 0);
  return given === undefined || others.length > 0 ? null : given.rate;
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

export interface SentPlay {
  readonly isPending: boolean;
  readonly variables: { readonly action: Action; readonly revisionSeen: number } | undefined;
}

export function selectAwaitedAction(
  pending: Action | null,
  sent: SentPlay,
  revision: number,
): Action | null {
  if (pending !== null) return pending;
  const isUnderWay = sent.isPending && sent.variables?.revisionSeen === revision;
  return isUnderWay ? sent.variables.action : null;
}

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
  return chosenBuild === null ? PLACEMENT_TYPES : new Set<ActionType>(BUILD_ACTIONS[chosenBuild]);
}

export interface ShownPurpose {
  readonly isPlanning: boolean;
  readonly chosenBuild: BuildChoice | null;
  readonly aimedCard: ProgressCardKind | null;
}

export function selectPressManner(
  view: SeatView,
  { isPlanning, chosenBuild, aimedCard }: ShownPurpose,
): PressManner {
  if (isPlanning) return 'plan';
  const hasPurpose =
    view.phase === 'setup' ||
    selectBoardDecision(view) !== null ||
    aimedCard !== null ||
    chosenBuild !== null;
  return hasPurpose ? 'place' : 'hint';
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

export type BottomMode = 'draft' | 'setup' | 'build';

export function selectBottomMode(draft: TradeDraft, isSetup: boolean): BottomMode {
  if (isDraftStarted(draft)) return 'draft';
  return isSetup ? 'setup' : 'build';
}

export function canLiftHandCards(view: SeatView): boolean {
  return selectTradeMoment(view).kind === 'incoming-offer' || isOfferable(view);
}

export interface OfferAnswerState {
  readonly seat: SeatIndex;
  readonly mark: AnswerMark;
  readonly canConfirm: boolean;
  readonly counter: TradeTerms | null;
}

export function projectOfferAnswers(offer: TradeOffer): OfferAnswerState[] {
  return offer.recipients.map((seat) => {
    const answer = readAnswer(offer, seat);
    return {
      seat,
      mark: answer?.kind ?? 'waiting',
      canConfirm: answer !== null && answer.kind !== 'refuse',
      counter: readCounterForProposer(offer, seat),
    };
  });
}

export type SetupStepState = 'done' | 'current' | 'next';

export function selectSetupStepState(index: number, current: number): SetupStepState {
  if (index < current) return 'done';
  return index === current ? 'current' : 'next';
}

export function isStackEmpty({ kind, count }: CardStack): boolean {
  return kind === 'progress' && count === 0;
}

export function selectRemainingCount(count: number, lifted: number): number {
  return Math.max(0, count - lifted);
}

function hidePlacementTargets(view: SeatView): SeatView {
  return { ...view, legalActions: [] };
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
