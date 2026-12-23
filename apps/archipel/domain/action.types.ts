import type {
  EdgeId,
  HandCard,
  HandCardCounts,
  NumberToken,
  Resource,
  Terrain,
  TileId,
  VertexId,
} from './board/board.types';
import type { CitiesAction, EventDieFace, ProgressCardKind } from './cities/cities.types';
import type { DicePair } from './dice.types';
import type { SeatIndex } from './game-settings.types';
import type {
  DevelopmentCardKind,
  OfferId,
  SeatController,
  TakeoverReason,
  TradeAnswer,
} from './game-state.types';
import type { RushAction } from './rush/rush.types';
import type { BlockerKind, SeaAction } from './sea/sea.types';

export type DevelopmentCardPlay =
  | { readonly kind: 'knight' }
  | { readonly kind: 'road-building' }
  | { readonly kind: 'year-of-plenty'; readonly resources: readonly [Resource, Resource] }
  | { readonly kind: 'monopoly'; readonly resource: Resource };

export type ClassicAction =
  | { readonly type: 'place-settlement'; readonly vertex: VertexId }
  | { readonly type: 'place-road'; readonly edge: EdgeId }
  | { readonly type: 'place-city'; readonly vertex: VertexId }
  | { readonly type: 'buy-development-card' }
  | { readonly type: 'play-development-card'; readonly card: DevelopmentCardPlay }
  | { readonly type: 'roll' }
  | { readonly type: 'discard'; readonly cards: HandCardCounts }
  | { readonly type: 'move-blocker'; readonly blocker: BlockerKind; readonly tile: TileId }
  | { readonly type: 'steal'; readonly victim: SeatIndex }
  | {
      readonly type: 'offer-trade';
      readonly give: HandCardCounts;
      readonly receive: HandCardCounts;
      readonly recipients: readonly SeatIndex[];
    }
  | { readonly type: 'answer-trade'; readonly offer: OfferId; readonly answer: TradeAnswer }
  | { readonly type: 'confirm-trade'; readonly offer: OfferId; readonly partner: SeatIndex }
  | { readonly type: 'withdraw-trade'; readonly offer: OfferId }
  | {
      readonly type: 'trade-with-bank';
      readonly give: HandCardCounts;
      readonly receive: HandCardCounts;
    }
  | { readonly type: 'end-turn' }
  | { readonly type: 'pass-build-window' };

// @FollowsBlueprint domain-types-module
export type Action = ClassicAction | RushAction | SeaAction | CitiesAction;

export type ActionType = Action['type'];

export type ServerEvent =
  | { readonly type: 'game-started'; readonly roster: readonly SeatController[] }
  | { readonly type: 'seat-taken-over'; readonly seat: SeatIndex; readonly reason: TakeoverReason }
  | { readonly type: 'seat-resumed'; readonly seat: SeatIndex }
  | { readonly type: 'build-window-closed'; readonly seat: SeatIndex }
  | { readonly type: 'offer-expired'; readonly offer: OfferId }
  | { readonly type: 'rush-rolled'; readonly interval: number };

export type ServerEventType = ServerEvent['type'];

export type Actor =
  | { readonly kind: 'seat'; readonly seat: SeatIndex }
  | { readonly kind: 'bot'; readonly seat: SeatIndex }
  | { readonly kind: 'clock' };

export interface StolenCard {
  readonly victim: SeatIndex;
  readonly card: HandCard;
}

export interface ProgressCardDraw {
  readonly seat: SeatIndex;
  readonly card: ProgressCardKind;
}

export interface RevealedTile {
  readonly tile: TileId;
  readonly terrain: Terrain;
  readonly numberToken: NumberToken | null;
}

export interface RandomOutcome {
  readonly firstSeat?: SeatIndex;
  readonly dice?: DicePair;
  readonly eventDie?: EventDieFace;
  readonly developmentCard?: DevelopmentCardKind;
  readonly progressCards?: readonly ProgressCardDraw[];
  readonly stolenCards?: readonly StolenCard[];
  readonly revealedTiles?: readonly RevealedTile[];
}

export interface ActionRecord {
  readonly revision: number;
  readonly actor: Actor;
  readonly action: Action | ServerEvent;
  readonly outcome: RandomOutcome | null;
  readonly at: string;
  readonly revisionSeen: number;
}

export const REFUSALS = [
  'wrong-phase',
  'not-your-turn',
  'seat-not-yours',
  'not-host',
  'not-enough-seats',
  'game-finished',
  'insufficient-resources',
  'bank-empty',
  'deck-empty',
  'no-pieces-left',
  'spot-taken',
  'spot-not-legal',
  'distance-rule',
  'not-connected-to-network',
  'not-your-piece',
  'blocker-must-move',
  'blocker-inactive',
  'friendly-blocker-protects',
  'invalid-steal-target',
  'invalid-discard',
  'card-not-playable',
  'invalid-trade',
  'rate-not-met',
  'trade-closed',
  'not-a-recipient',
  'partner-has-not-accepted',
  'already-voted',
  'not-coastal',
  'ship-not-movable',
  'pirate-blocks',
  'invalid-choice',
  'improvement-maxed',
  'city-required',
  'wall-limit-reached',
  'defender-not-allowed',
  'defender-inactive',
  'defender-already-acted',
  'defender-level-maxed',
  'nothing-to-decide',
] as const;

export type Refusal = (typeof REFUSALS)[number];
