// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: 2026 Jackson Stokes
// SPDX-FileContributor: ported to TypeScript from https://github.com/jvstokes/catan engine/catan.cpp (greedy_action), generalized from two seats to six
import type { RandomDraw } from '@borso/shared/random/seeded-generator';
import type { Action, ActionType } from '@domain/action.types';
import { requireTile, requireVertex } from '@domain/board/board-graph.core';
import { countPips, scoreHarvest } from '@domain/board/harvest-score.core';
import type { BotStyle, SeatIndex } from '@domain/game-settings.types';
import { LARGEST_ARMY_MINIMUM } from '@domain/rules/award.core';
import type { SeatView } from '@domain/views/seat-view.types';
import { projectAction, readPosition } from './bot-position.core';
import { STYLE_WEIGHTS } from './bot-styles.core';
import { chooseDiceBeforeRoll } from './expansion-value.core';
import { canVoteDone, listLegalOfType, readOwnSeat, readPublicState } from './bot-view.core';
import { scoreGreedyValue } from './greedy-value.core';

export const TIE_BREAK_NOISE = 1e-3;

const ENDING_MOVES: ReadonlySet<ActionType> = new Set<ActionType>([
  'end-turn',
  'pass-build-window',
]);

export function isBlocked(view: SeatView): boolean {
  const seat = readOwnSeat(view);
  const isProducing = countPips(requireTile(view.board, view.blocker).face) > 0;
  return (
    isProducing &&
    view.buildings.some(
      (building) =>
        building.seat === seat &&
        requireVertex(view.board, building.vertex).tiles.includes(view.blocker),
    )
  );
}

export function canTakeLargestArmy(view: SeatView, seat: SeatIndex): boolean {
  const knights = readPublicState(view, seat).playedKnights + 1;
  const holder = view.seats.find((current) => current.seat === view.awards.largestArmy);
  return (
    view.awards.largestArmy !== seat &&
    knights >= LARGEST_ARMY_MINIMUM &&
    (holder === undefined || knights > holder.playedKnights)
  );
}

export function chooseBeforeRoll(view: SeatView): Action | null {
  const knight = listLegalOfType(view, 'play-development-card').find(
    // Stryker disable next-line ConditionalExpression: equivalent mutant, since the rules list no card but the knight before the roll
    (action) => action.card.kind === 'knight',
  );
  if (knight !== undefined && (isBlocked(view) || canTakeLargestArmy(view, readOwnSeat(view))))
    return knight;
  return chooseDiceBeforeRoll(view) ?? listLegalOfType(view, 'roll')[0] ?? null;
}

export function listEndingMoves(view: SeatView): Action[] {
  const listed = view.legalActions.filter((action) => ENDING_MOVES.has(action.type));
  return canVoteDone(view) ? [...listed, { type: 'vote-done' }] : listed;
}

function readHarvest(view: SeatView, action: Action): number {
  return action.type === 'place-settlement' ? scoreHarvest(view.board, action.vertex) : 0;
}

function listValuedMoves(view: SeatView): readonly Action[] {
  if (view.phase !== 'setup') return view.legalActions;
  const best = Math.max(...view.legalActions.map((action) => readHarvest(view, action)));
  return view.legalActions.filter((action) => readHarvest(view, action) === best);
}

export interface ValuedMove<TMove extends Action> {
  readonly action: TMove;
  readonly value: number;
  readonly ranked: number;
}

export function selectBestMove<TMove extends Action>(
  actions: readonly TMove[],
  valueOf: (action: TMove) => number,
  draw: RandomDraw,
): ValuedMove<TMove> | undefined {
  return actions
    .map((action) => {
      const value = valueOf(action);
      return { action, value, ranked: value + TIE_BREAK_NOISE * draw() };
    })
    .reduce<ValuedMove<TMove> | undefined>(
      (kept, entry) => (kept === undefined || entry.ranked > kept.ranked ? entry : kept),
      undefined,
    );
}

// @FollowsBlueprint core-decision
export function chooseCasualMove(view: SeatView, style: BotStyle, draw: RandomDraw): Action | null {
  if (view.phase === 'roll') return chooseBeforeRoll(view);
  const weights = STYLE_WEIGHTS[style];
  const position = readPosition(view);
  const baseline = scoreGreedyValue(position, weights);
  const best = selectBestMove(
    listValuedMoves(view),
    (action) => scoreGreedyValue(projectAction(view, position, action, weights), weights),
    draw,
  );
  const requiresPlacement = view.phase === 'setup';
  if (best !== undefined && (requiresPlacement || best.value > baseline)) return best.action;
  return listEndingMoves(view)[0] ?? null;
}
