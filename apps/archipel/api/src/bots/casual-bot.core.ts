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
import {
  pickAtRandom,
  scoreBlockerTile,
  scoreOption,
  selectHighestScore,
} from './bot-decision.core';
import { projectAction, readPosition } from './bot-position.core';
import type { BotPosition } from './bot-position.types';
import { STYLE_WEIGHTS } from './bot-styles.core';
import { chooseDiceBeforeRoll } from './expansion-value.core';
import { canVoteDone, listLegalOfType, readOwnSeat, readPublicState } from './bot-view.core';
import { scoreGreedyValue } from './greedy-value.core';

export const TIE_BREAK_NOISE = 1e-3;
export const GOOD_CORNER_SHARE = 0.65;
export const MISSED_MOVE_CHANCE = 0.3;
const EVEN_LEADER_SHARE = 1;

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

interface Valuer {
  readonly baseline: number;
  readonly project: (action: Action) => BotPosition;
  readonly valueOf: (action: Action) => number;
}

function readValuer(view: SeatView, style: BotStyle): Valuer {
  const weights = STYLE_WEIGHTS[style];
  const position = readPosition(view);
  const project = (action: Action): BotPosition => projectAction(view, position, action, weights);
  return {
    baseline: scoreGreedyValue(position, weights),
    project,
    valueOf: (action) => scoreGreedyValue(project(action), weights),
  };
}

// @FollowsBlueprint core-decision
export function chooseGreedyMove(view: SeatView, style: BotStyle, draw: RandomDraw): Action | null {
  if (view.phase === 'roll') return chooseBeforeRoll(view);
  const { baseline, valueOf } = readValuer(view, style);
  const best = selectBestMove(view.legalActions, valueOf, draw);
  const requiresPlacement = view.phase === 'setup';
  if (best !== undefined && (requiresPlacement || best.value > baseline)) return best.action;
  return listEndingMoves(view)[0] ?? null;
}

function chooseGoodCorner(view: SeatView, draw: RandomDraw): Action | undefined {
  const corners = listLegalOfType(view, 'place-settlement').map((action) => ({
    action,
    harvest: scoreHarvest(view.board, action.vertex),
  }));
  const best = Math.max(...corners.map((corner) => corner.harvest));
  const good = corners.filter((corner) => corner.harvest >= GOOD_CORNER_SHARE * best);
  return pickAtRandom(good, draw)?.action;
}

function chooseSecondIdea(view: SeatView, style: BotStyle, draw: RandomDraw): Action | null {
  const { baseline, project, valueOf } = readValuer(view, style);
  const best = selectBestMove(view.legalActions, valueOf, draw)?.action;
  if (best === undefined || project(best).victoryPoints >= view.settings.pointTarget) return null;
  const second = selectBestMove(
    view.legalActions.filter((action) => action.type !== best.type),
    valueOf,
    draw,
  );
  return second !== undefined && second.value > baseline ? second.action : null;
}

// @FollowsBlueprint core-decision
export function chooseCasualMove(view: SeatView, style: BotStyle, draw: RandomDraw): Action | null {
  if (view.phase === 'setup') {
    return chooseGoodCorner(view, draw) ?? chooseGreedyMove(view, style, draw);
  }
  const isMissing = view.phase !== 'roll' && draw() < MISSED_MOVE_CHANCE;
  const missed = isMissing ? chooseSecondIdea(view, style, draw) : null;
  return missed ?? chooseGreedyMove(view, style, draw);
}

function scoreCasualOption(view: SeatView, option: Action, style: BotStyle): number {
  if (option.type === 'move-blocker' && option.blocker === 'blocker') {
    return scoreBlockerTile(view, option.tile, EVEN_LEADER_SHARE);
  }
  if (option.type === 'steal') return readPublicState(view, option.victim).handCount;
  return scoreOption(view, option, style);
}

export function chooseCasualOption(
  view: SeatView,
  options: readonly Action[],
  style: BotStyle,
): Action | undefined {
  return selectHighestScore(options, (option) => scoreCasualOption(view, option, style));
}
