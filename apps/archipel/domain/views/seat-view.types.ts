import type { Action } from '../action.types';
import type { Board, HandCardCounts, TileId, VertexId } from '../board/board.types';
import type {
  CitiesSeatState,
  CitiesState,
  ImprovementTrack,
  ProgressCardCounts,
} from '../cities/cities.types';
import type { GameSettings, SeatIndex } from '../game-settings.types';
import type {
  AwardState,
  Building,
  Deadline,
  DevelopmentCardCounts,
  DiceRoll,
  PendingDecision,
  Phase,
  Road,
  SeatController,
  SetupState,
  Supply,
  TradeOffer,
  TurnState,
} from '../game-state.types';
import type { RushState } from '../rush/rush.types';
import type { SeaState } from '../sea/sea.types';

export type Viewer =
  | { readonly kind: 'seat'; readonly seat: SeatIndex }
  | { readonly kind: 'spectator' }
  | { readonly kind: 'replay' };

export interface SeatPublicState {
  readonly seat: SeatIndex;
  readonly controller: SeatController;
  readonly handCount: number;
  readonly developmentCardCount: number;
  readonly playedKnights: number;
  readonly roadLength: number;
  readonly supply: Supply;
  readonly publicVictoryPoints: number;
}

export type Peek =
  | { readonly kind: 'hand'; readonly seat: SeatIndex; readonly cards: HandCardCounts }
  | {
      readonly kind: 'progress-cards';
      readonly seat: SeatIndex;
      readonly cards: ProgressCardCounts;
    };

export interface OwnHand {
  readonly hand: HandCardCounts;
  readonly developmentCards: DevelopmentCardCounts;
  readonly developmentCardsBoughtThisTurn: DevelopmentCardCounts;
  readonly progressCards: ProgressCardCounts | null;
  readonly peek: Peek | null;
}

export interface DeckCounts {
  readonly developmentCards: number;
  readonly balancedDice: number | null;
  readonly progressCards: Readonly<Record<ImprovementTrack, number>> | null;
  readonly hiddenTiles: number | null;
}

export type SeaPublicState = Omit<SeaState, 'hiddenTiles'>;

export interface CitiesSeatPublicState {
  readonly seat: SeatIndex;
  readonly improvements: Readonly<Record<ImprovementTrack, number>>;
  readonly progressCardCount: number;
  readonly progressVictoryPoints: number;
  readonly defenderOfTheRealmPoints: number;
  readonly cheapTradeCard: CitiesSeatState['cheapTradeCard'];
  readonly activeStrength: number;
}

export interface CitiesPublicState extends Omit<CitiesState, 'seats' | 'progressDecks'> {
  readonly seats: readonly CitiesSeatPublicState[];
  readonly barbarianStrength: number;
}

export interface HarvestHint {
  readonly vertex: VertexId;
  readonly score: number;
  readonly isBest: boolean;
}

// @FollowsBlueprint domain-types-module
export interface SeatView {
  readonly viewer: Viewer;
  readonly revision: number;
  readonly phase: Phase;
  readonly settings: GameSettings;
  readonly board: Board;
  readonly buildings: readonly Building[];
  readonly roads: readonly Road[];
  readonly blocker: TileId;
  readonly seats: readonly SeatPublicState[];
  readonly ownHand: OwnHand | null;
  readonly setup: SetupState | null;
  readonly turn: TurnState | null;
  readonly rush: RushState | null;
  readonly deckCounts: DeckCounts;
  readonly bank: HandCardCounts;
  readonly awards: AwardState;
  readonly trades: readonly TradeOffer[];
  readonly pending: readonly PendingDecision[];
  readonly sea: SeaPublicState | null;
  readonly cities: CitiesPublicState | null;
  readonly deadlines: readonly Deadline[];
  readonly diceHistory: readonly DiceRoll[];
  readonly winner: SeatIndex | null;
  readonly connectedSeats: readonly SeatIndex[];
  readonly legalActions: readonly Action[];
  readonly harvestHints: readonly HarvestHint[];
}
