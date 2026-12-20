import type { Refusal } from '../action.types';
import type { HandCard, HandCardCounts, TileId } from '../board/board.types';
import { isLandTile } from '../board/coast.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { moveCardsBetweenSeats, moveCardsFromBank } from '../rules/build-cost.core';
import { refuseTurnAction, updateSeat } from '../rules/game-access.core';
import { changeCount, hasCards, readCount } from '../rules/hand.core';
import { decidePlay, type Play, refusePlay } from '../rules/play.core';
import { readCitiesSeat, updateCities, updateCitiesSeat } from './cities-access.core';
import type { ProgressCardKind, ProgressCardPlay } from './cities.types';
import { placeWall, refuseWallSpot } from './city-wall.core';
import { readCardTrack } from './progress-draw.core';

export const FREE_ROADS = 2;
export const BANK_GIFT_CARDS = 2;

const SUPPORTED_KINDS = [
  'double-wheat',
  'double-ore',
  'free-roads',
  'free-city-wall',
  'resource-levy',
  'commodity-levy',
  'activate-all-defenders',
  'blocker-sweep',
] as const satisfies readonly ProgressCardKind[];

type SupportedPlay = Extract<ProgressCardPlay, { readonly kind: (typeof SUPPORTED_KINDS)[number] }>;

const SUPPORTED: ReadonlySet<ProgressCardKind> = new Set(SUPPORTED_KINDS);

interface Effect {
  readonly refusal: Refusal | null;
  readonly change: (state: GameState) => GameState;
}

function isSupportedPlay(card: ProgressCardPlay): card is SupportedPlay {
  return SUPPORTED.has(card.kind);
}

function describeBankGift(state: GameState, seat: SeatIndex, gift: HandCardCounts): Effect {
  return {
    refusal: hasCards(state.bank, gift) ? null : 'bank-empty',
    change: (current) => moveCardsFromBank(current, seat, gift),
  };
}

function levyCard(state: GameState, seat: SeatIndex, card: HandCard): GameState {
  return state.seats
    .filter((current) => readCount(current.hand, card) > 0)
    .reduce(
      (levied, current) => moveCardsBetweenSeats(levied, current.seat, seat, { [card]: 1 }),
      state,
    );
}

function refuseSweep(state: GameState, tile: TileId): Refusal | null {
  if (tile === state.blocker) return 'blocker-must-move';
  const target = state.board.tiles[tile];
  return target !== undefined && isLandTile(target) ? null : 'spot-not-legal';
}

function describeEffect(state: GameState, seat: SeatIndex, card: SupportedPlay): Effect {
  switch (card.kind) {
    case 'double-wheat':
      return describeBankGift(state, seat, { wheat: BANK_GIFT_CARDS });
    case 'double-ore':
      return describeBankGift(state, seat, { ore: BANK_GIFT_CARDS });
    case 'free-roads':
      return {
        refusal: null,
        change: (current) =>
          updateSeat(current, seat, (holder) => ({
            ...holder,
            freeRoads: Math.min(FREE_ROADS, holder.supply.roads),
          })),
      };
    case 'free-city-wall':
      return {
        refusal: refuseWallSpot(state, seat, card.vertex),
        change: (current) => placeWall(current, card.vertex),
      };
    case 'resource-levy':
      return { refusal: null, change: (current) => levyCard(current, seat, card.resource) };
    case 'commodity-levy':
      return { refusal: null, change: (current) => levyCard(current, seat, card.commodity) };
    case 'activate-all-defenders':
      return {
        refusal: null,
        change: (current) =>
          updateCities(current, (cities) => ({
            defenders: cities.defenders.map((defender) =>
              defender.seat === seat ? { ...defender, isActive: true } : defender,
            ),
          })),
      };
    case 'blocker-sweep':
      return {
        refusal: refuseSweep(state, card.tile),
        change: (current) => ({ ...current, blocker: card.tile }),
      };
  }
}

function returnCardToDeck(state: GameState, seat: SeatIndex, kind: ProgressCardKind): GameState {
  const track = readCardTrack(kind);
  const spent = updateCitiesSeat(state, seat, (current) => ({
    progressCards: changeCount(current.progressCards, kind, -1),
  }));
  return updateCities(spent, (cities) => ({
    progressDecks: {
      ...cities.progressDecks,
      [track]: changeCount(cities.progressDecks[track], kind, 1),
    },
  }));
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function preparePlayProgressCard(
  state: GameState,
  seat: SeatIndex,
  card: ProgressCardPlay,
): Play {
  const turnRefusal = refuseTurnAction(state, seat, ['main']);
  if (turnRefusal !== null) return refusePlay(turnRefusal);
  const held = readCount(readCitiesSeat(state, seat).progressCards, card.kind);
  if (held === 0 || !isSupportedPlay(card)) return refusePlay('card-not-playable');
  const effect = describeEffect(state, seat, card);
  return decidePlay(effect.refusal, () => effect.change(returnCardToDeck(state, seat, card.kind)));
}
