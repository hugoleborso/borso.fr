import type { Refusal } from '../action.types';
import type { HandCardCounts, NumberToken, TileId, VertexId } from '../board/board.types';
import { readNumberToken } from '../board/coast.core';
import type { DicePair } from '../dice.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { refuseCity, upgradeToCity } from '../rules/build.core';
import { EVERY_DICE_PAIR, hasPair } from '../rules/dice.core';
import { requireCities, updateCities } from './cities-access.core';
import type { ImprovementTrack } from './cities.types';
import { promote, refusePromote } from './defender.core';
import { improve, refuseImprovement } from './improvement.core';
import { describeEffect, type ProgressEffect } from './progress-effect.core';

export const CHEAPER_CITY_COST: HandCardCounts = { wheat: 1, ore: 2 };
export const IMPROVEMENT_DISCOUNT = 1;
export const FREE_PROMOTIONS = 2;

// eslint-disable-next-line no-magic-numbers -- the red numbers and the two rarest totals, which the genre never lets a swap move
const FIXED_TOKENS: readonly NumberToken[] = [2, 6, 8, 12];
const UNSWAPPABLE_TOKENS = new Set<NumberToken | null>([null, ...FIXED_TOKENS]);

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function describeChooseDice(state: GameState, dice: DicePair): ProgressEffect {
  const isFree = requireCities(state).chosenDice === null;
  return describeEffect(
    isFree && hasPair(state.decks.balancedDice ?? EVERY_DICE_PAIR, dice) ? null : 'invalid-choice',
    (current) => updateCities(current, () => ({ chosenDice: dice })),
  );
}

function readSwappableToken(state: GameState, tile: TileId): NumberToken | null {
  const target = state.board.tiles[tile];
  const token = target === undefined ? null : readNumberToken(target.face);
  return UNSWAPPABLE_TOKENS.has(token) ? null : token;
}

function refuseSwap(state: GameState, tiles: readonly [TileId, TileId]): Refusal | null {
  const tokens = new Set(tiles.map((tile) => readSwappableToken(state, tile)));
  if (tokens.has(null)) return 'spot-not-legal';
  return tokens.size === 1 ? 'invalid-choice' : null;
}

function swapTokens(state: GameState, tiles: readonly [TileId, TileId]): GameState {
  const [first, second] = tiles;
  const tokenOf = (tile: TileId): NumberToken | null => readSwappableToken(state, tile);
  return {
    ...state,
    board: {
      ...state.board,
      tiles: state.board.tiles.map((tile) => {
        // Stryker disable next-line ConditionalExpression,StringLiteral: equivalent mutant, since a hidden tile reads no token, so the swap of one is refused before it gets here, and the check only narrows the face type.
        if (tile.face.kind === 'hidden' || !tiles.includes(tile.id)) return tile;
        const numberToken = tokenOf(tile.id === first ? second : first);
        return { ...tile, face: { ...tile.face, numberToken } };
      }),
    },
  };
}

export function describeSwapTokens(
  state: GameState,
  tiles: readonly [TileId, TileId],
): ProgressEffect {
  return describeEffect(refuseSwap(state, tiles), (current) => swapTokens(current, tiles));
}

export function describeCheaperImprovement(
  state: GameState,
  seat: SeatIndex,
  track: ImprovementTrack,
): ProgressEffect {
  return describeEffect(refuseImprovement(state, seat, track, IMPROVEMENT_DISCOUNT), (current) =>
    improve(current, seat, track, IMPROVEMENT_DISCOUNT),
  );
}

export function describeCheaperCity(
  state: GameState,
  seat: SeatIndex,
  vertex: VertexId,
): ProgressEffect {
  return describeEffect(refuseCity(state, seat, vertex, CHEAPER_CITY_COST), (current) =>
    upgradeToCity(current, seat, vertex, CHEAPER_CITY_COST),
  );
}

function refusePromotions(
  state: GameState,
  seat: SeatIndex,
  defenders: readonly VertexId[],
): Refusal | null {
  const isDistinct = new Set(defenders).size === defenders.length;
  if (defenders.length === 0 || defenders.length > FREE_PROMOTIONS || !isDistinct) {
    return 'invalid-choice';
  }
  const walk = defenders.reduce<{ readonly state: GameState; readonly refusal: Refusal | null }>(
    (step, vertex) => {
      if (step.refusal !== null) return step;
      const refusal = refusePromote(step.state, seat, vertex, {});
      return { state: refusal === null ? promote(step.state, vertex) : step.state, refusal };
    },
    { state, refusal: null },
  );
  return walk.refusal;
}

export function describeFreePromotions(
  state: GameState,
  seat: SeatIndex,
  defenders: readonly VertexId[],
): ProgressEffect {
  return describeEffect(refusePromotions(state, seat, defenders), (current) =>
    defenders.reduce(promote, current),
  );
}
