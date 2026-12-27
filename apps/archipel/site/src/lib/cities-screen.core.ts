import type { Action } from '@domain/action.types';
import type { Commodity, HandCard } from '@domain/board/board.types';
import { BARBARIAN_TRACK_LENGTH } from '@domain/cities/barbarian.core';
import {
  type EventDieFace,
  IMPROVEMENT_TRACKS,
  type ImprovementTrack,
  PROGRESS_CARDS,
  type ProgressCardKind,
  type ProgressCardPlay,
} from '@domain/cities/cities.types';
import {
  computeImprovementCost,
  TOP_IMPROVEMENT_LEVEL,
  TRACK_COMMODITIES,
} from '@domain/cities/improvement.core';
import type { Expansion } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { type CardRefusal, explainProgressRefusal } from './card-refusal.core';
import { listOfferedOfType, isOwingDecision, selectOwnSeat } from './game-screen.core';

export interface TrackState {
  readonly track: ImprovementTrack;
  readonly level: number;
  readonly top: number;
  readonly commodity: Commodity;
  readonly cost: number | null;
  readonly improve: Action | null;
  readonly hasMetropolis: boolean;
}

export interface BarbarianState {
  readonly position: number;
  readonly length: number;
  readonly strength: number;
  readonly defense: number;
}

export interface ProgressCardState {
  readonly kind: ProgressCardKind;
  readonly track: ImprovementTrack;
  readonly count: number;
  readonly plays: readonly ProgressCardPlay[];
  readonly refusal: CardRefusal | null;
}

export type ProgressAim = 'direct' | 'card' | 'board' | 'dice' | 'track' | 'seat';

const PROGRESS_ORDER: readonly { kind: ProgressCardKind; track: ImprovementTrack }[] =
  IMPROVEMENT_TRACKS.flatMap((track) => PROGRESS_CARDS[track].map((kind) => ({ kind, track })));

// @FollowsBlueprint core-view-projection
export function projectImprovementTracks(view: SeatView): TrackState[] {
  const own = selectOwnSeat(view);
  const { cities } = view;
  if (cities === null) return [];
  const seat = cities.seats.find((entry) => entry.seat === own);
  if (seat === undefined) return [];
  const improves = listOfferedOfType(view, 'improve-city');
  return IMPROVEMENT_TRACKS.map((track) => ({
    track,
    level: seat.improvements[track],
    top: TOP_IMPROVEMENT_LEVEL,
    commodity: TRACK_COMMODITIES[track],
    cost:
      seat.improvements[track] === TOP_IMPROVEMENT_LEVEL
        ? null
        : computeImprovementCost(seat.improvements[track]),
    improve: improves.find((action) => action.track === track) ?? null,
    hasMetropolis: cities.metropolises.some(
      (metropolis) => metropolis.track === track && metropolis.seat === own,
    ),
  }));
}

export function projectBarbarianTrack(view: SeatView): BarbarianState | null {
  const { cities } = view;
  if (cities === null) return null;
  return {
    position: cities.barbarianPosition,
    length: BARBARIAN_TRACK_LENGTH,
    strength: cities.barbarianStrength,
    defense: cities.seats.reduce((total, seat) => total + seat.activeStrength, 0),
  };
}

export function selectLastEventDie(view: SeatView): EventDieFace | null {
  return view.diceHistory.at(-1)?.eventDie ?? null;
}

export function projectProgressCards(view: SeatView): ProgressCardState[] {
  const held = view.ownHand?.progressCards ?? {};
  const plays = listOfferedOfType(view, 'play-progress-card').map((action) => action.card);
  return PROGRESS_ORDER.flatMap(({ kind, track }) => {
    const count = held[kind] ?? 0;
    return count === 0
      ? []
      : [
          {
            kind,
            track,
            count,
            plays: plays.filter((play) => play.kind === kind),
            refusal: explainProgressRefusal(view, kind),
          },
        ];
  });
}

export function readProgressAim(plays: readonly ProgressCardPlay[]): ProgressAim {
  const [first] = plays;
  if (first === undefined) return 'direct';
  switch (first.kind) {
    case 'resource-levy':
    case 'commodity-levy':
    case 'cheap-trades':
      return 'card';
    case 'free-city-wall':
    case 'blocker-sweep':
    case 'cheaper-city':
    case 'place-merchant':
    case 'remove-road':
    case 'swap-number-tokens':
    case 'free-promotions':
    case 'displace-defender':
      return 'board';
    case 'choose-dice':
      return 'dice';
    case 'cheaper-improvement':
      return 'track';
    case 'take-from-leader':
    case 'desert-defender':
    case 'spy':
      return 'seat';
    case 'double-wheat':
    case 'double-ore':
    case 'free-roads':
    case 'forced-exchange':
    case 'sabotage':
    case 'activate-all-defenders':
    case 'collect-gifts':
      return 'direct';
  }
}

export function requiresPicker({ plays }: ProgressCardState): boolean {
  const aim = readProgressAim(plays);
  return aim !== 'direct' && aim !== 'board';
}

export interface ProgressChoice {
  readonly aimed: ProgressCardKind | null;
  readonly play: ProgressCardPlay | null;
}

const NO_CHOICE: ProgressChoice = { aimed: null, play: null };

export function decideProgressChoice(
  card: ProgressCardState | null,
  picked: ProgressCardPlay | null,
): ProgressChoice {
  if (card === null) return NO_CHOICE;
  const [first] = card.plays;
  if (first === undefined) return NO_CHOICE;
  switch (readProgressAim(card.plays)) {
    case 'board':
      return { aimed: card.kind, play: null };
    case 'direct':
      return { aimed: null, play: first };
    case 'card':
    case 'dice':
    case 'track':
    case 'seat':
      return { aimed: null, play: picked };
  }
}

export function readPickedCard(play: ProgressCardPlay): HandCard | null {
  switch (play.kind) {
    case 'resource-levy':
      return play.resource;
    case 'commodity-levy':
      return play.commodity;
    case 'cheap-trades':
      return play.card;
    default:
      return null;
  }
}

export function readAimMoment(view: SeatView): string {
  const { phase, turn, rush } = view;
  return JSON.stringify([phase, turn, rush?.interval, isOwingDecision(view)]);
}

export function aimProgressCard(view: SeatView, kind: ProgressCardKind | null): SeatView {
  if (kind === null) return view;
  return {
    ...view,
    legalActions: view.legalActions.filter(
      (action) => action.type === 'play-progress-card' && action.card.kind === kind,
    ),
  };
}

function isDeclinedRelocation(action: Action): boolean {
  switch (action.type) {
    case 'relocate-defender':
      return action.to === null;
    // Stryker disable next-line ConditionalExpression: equivalent mutant, dropping this branch returns undefined, which every caller reads as false.
    default:
      return false;
  }
}

export function selectSkipDecision(view: SeatView): Action | null {
  return view.legalActions.find(isDeclinedRelocation) ?? null;
}

export function requiresTallTable(expansions: readonly Expansion[]): boolean {
  return expansions.includes('sea') && expansions.includes('cities');
}
