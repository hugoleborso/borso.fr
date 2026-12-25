import type { Board, EdgeId, HandCardCounts, TileId, VertexId } from './board/board.types';
import type { CitiesDecision, CitiesState, EventDieFace } from './cities/cities.types';
import type { DicePair } from './dice.types';
import type { BotProfile, GameSettings, SeatIndex } from './game-settings.types';
import type { RushState } from './rush/rush.types';
import type { BlockerKind, SeaDecision, SeaState } from './sea/sea.types';

export const PHASES = [
  'lobby',
  'setup',
  'roll',
  'main',
  'build-window',
  'awaiting-decisions',
  'rush-live',
  'rush-paused',
  'finished',
] as const;
export type Phase = (typeof PHASES)[number];

export const GAME_STATUSES = ['lobby', 'live', 'finished'] as const;
export type GameStatus = (typeof GAME_STATUSES)[number];

export const DEVELOPMENT_CARDS = [
  'knight',
  'road-building',
  'year-of-plenty',
  'monopoly',
  'victory-point',
] as const;
export type DevelopmentCardKind = (typeof DEVELOPMENT_CARDS)[number];

export type DevelopmentCardCounts = Readonly<Partial<Record<DevelopmentCardKind, number>>>;

export const BUILDING_KINDS = ['settlement', 'city'] as const;
export type BuildingKind = (typeof BUILDING_KINDS)[number];

// @FollowsBlueprint domain-types-module
export interface Building {
  readonly vertex: VertexId;
  readonly seat: SeatIndex;
  readonly kind: BuildingKind;
}

export interface Road {
  readonly edge: EdgeId;
  readonly seat: SeatIndex;
}

export const TAKEOVER_REASONS = ['absent', 'turn-timer'] as const;
export type TakeoverReason = (typeof TAKEOVER_REASONS)[number];

export type SeatController =
  | { readonly kind: 'human' }
  | { readonly kind: 'bot'; readonly profile: BotProfile }
  | { readonly kind: 'taken-over'; readonly reason: TakeoverReason; readonly since: string };

export interface Supply {
  readonly settlements: number;
  readonly cities: number;
  readonly roads: number;
  readonly ships: number;
}

export interface SeatTurnFlags {
  readonly hasPlayedDevelopmentCard: boolean;
  readonly developmentCardsBought: DevelopmentCardCounts;
  readonly hasMovedShip: boolean;
  readonly shipsPlaced: readonly EdgeId[];
}

export interface SeatState {
  readonly seat: SeatIndex;
  readonly controller: SeatController;
  readonly hand: HandCardCounts;
  readonly developmentCards: DevelopmentCardCounts;
  readonly playedKnights: number;
  readonly supply: Supply;
  readonly freeRoads: number;
  readonly thisTurn: SeatTurnFlags;
}

export const SETUP_PLACEMENTS = ['settlement', 'city', 'road', 'ship'] as const;
export type SetupPlacement = (typeof SETUP_PLACEMENTS)[number];

export interface SetupState {
  readonly order: readonly SeatIndex[];
  readonly step: number;
  readonly awaiting: SetupPlacement;
  readonly lastBuilding: VertexId | null;
}

export interface BuildWindowState {
  readonly seat: SeatIndex;
  readonly remaining: readonly SeatIndex[];
}

export interface TurnState {
  readonly seat: SeatIndex;
  readonly number: number;
  readonly hasRolled: boolean;
  readonly buildWindow: BuildWindowState | null;
}

export interface DeckState {
  readonly developmentCards: DevelopmentCardCounts;
  readonly balancedDice: readonly DicePair[] | null;
}

export interface AwardState {
  readonly longestRoad: SeatIndex | null;
  readonly largestArmy: SeatIndex | null;
}

export type OfferId = number;

export type TradeAnswer =
  | { readonly kind: 'accept' }
  | { readonly kind: 'refuse' }
  | { readonly kind: 'counter'; readonly give: HandCardCounts; readonly receive: HandCardCounts };

export interface TradeAnswerEntry {
  readonly seat: SeatIndex;
  readonly answer: TradeAnswer;
}

export interface TradeOffer {
  readonly id: OfferId;
  readonly from: SeatIndex;
  readonly give: HandCardCounts;
  readonly receive: HandCardCounts;
  readonly recipients: readonly SeatIndex[];
  readonly answers: readonly TradeAnswerEntry[];
  readonly expiresAt: string | null;
}

export interface DeclinedTerms {
  readonly seat: SeatIndex;
  readonly give: HandCardCounts;
  readonly receive: HandCardCounts;
  readonly turn: number;
}

export type Deadline =
  | { readonly kind: 'rush-roll'; readonly at: string }
  | { readonly kind: 'forced-steal'; readonly seat: SeatIndex; readonly at: string }
  | { readonly kind: 'bot-due'; readonly seat: SeatIndex; readonly at: string }
  | { readonly kind: 'takeover'; readonly seat: SeatIndex; readonly at: string }
  | { readonly kind: 'build-window'; readonly seat: SeatIndex; readonly at: string }
  | { readonly kind: 'turn-timer'; readonly seat: SeatIndex; readonly at: string }
  | { readonly kind: 'trade-expiry'; readonly offer: OfferId; readonly at: string };

export interface DiceRoll {
  readonly revision: number;
  readonly dice: DicePair;
  readonly eventDie: EventDieFace | null;
  readonly roller: SeatIndex | null;
}

export const DISCARD_CAUSES = ['seven', 'sabotage'] as const;
export type DiscardCause = (typeof DISCARD_CAUSES)[number];

export type ClassicDecision =
  | {
      readonly kind: 'discard';
      readonly seat: SeatIndex;
      readonly count: number;
      readonly cause: DiscardCause;
    }
  | {
      readonly kind: 'move-blocker';
      readonly seat: SeatIndex;
      readonly blockers: readonly BlockerKind[];
    }
  | { readonly kind: 'steal'; readonly seat: SeatIndex; readonly victims: readonly SeatIndex[] };

export type PendingDecision = ClassicDecision | SeaDecision | CitiesDecision;

export interface GameState {
  readonly revision: number;
  readonly phase: Phase;
  readonly settings: GameSettings;
  readonly board: Board;
  readonly buildings: readonly Building[];
  readonly roads: readonly Road[];
  readonly blocker: TileId;
  readonly seats: readonly SeatState[];
  readonly setup: SetupState | null;
  readonly turn: TurnState | null;
  readonly rush: RushState | null;
  readonly decks: DeckState;
  readonly bank: HandCardCounts;
  readonly awards: AwardState;
  readonly trades: readonly TradeOffer[];
  readonly declinedTerms: readonly DeclinedTerms[];
  readonly pending: readonly PendingDecision[];
  readonly sea: SeaState | null;
  readonly cities: CitiesState | null;
  readonly deadlines: readonly Deadline[];
  readonly diceHistory: readonly DiceRoll[];
  readonly winner: SeatIndex | null;
}
