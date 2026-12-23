import type { RandomDraw } from '@borso/shared/random/seeded-generator';
import type { Action, ActionType, RandomOutcome } from '@domain/action.types';
import type { BotStyle, SeatIndex } from '@domain/game-settings.types';
import { DEVELOPMENT_CARDS, type GameState } from '@domain/game-state.types';
import { prepareAction } from '@domain/reduce.core';
import type { Play } from '@domain/rules/play.core';
import { settleVictory } from '@domain/rules/victory.core';
import { readCount } from '@domain/rules/hand.core';
import { listLegalActions } from '@domain/rules/legal-actions.core';
import { listTilesToReveal } from '@domain/sea/hidden-tile.core';
import type { SeatView } from '@domain/views/seat-view.types';
import { projectAction, readPosition } from './bot-position.core';
import { STYLE_WEIGHTS, type StyleWeights } from './bot-styles.core';
import { readOwnSeat } from './bot-view.core';
import { chooseCasualMove } from './casual-bot.core';
import { projectExpertAction } from './expert-projection.core';
import { scoreGreedyValue } from './greedy-value.core';
import { choosePlannedOpening } from './opening.core';
import { readPositionOfState, rebuildState, viewStateAs } from './rebuilt-state.core';
import { isBuildingPhase, playBuildingPhase } from './solid-bot.core';

export const EXPERT_NODE_BUDGET = 80;
export const EXPERT_RUSH_NODE_BUDGET = 40;
export const EXPERT_DEPTH = 4;
export const EXPERT_BEAM_WIDTH = 4;
export const WIN_VALUE = 1000;
export const MOST_POINTS_IN_A_TURN = 4;
export const SEARCH_MOMENT = '2026-01-01T00:00:00.000Z';

export const SEARCHED_MOVES: ReadonlySet<ActionType> = new Set<ActionType>([
  'place-settlement',
  'place-city',
  'place-road',
  'place-ship',
  'move-ship',
  'buy-development-card',
  'play-development-card',
  'trade-with-bank',
  'improve-city',
  'play-progress-card',
]);

interface Line {
  readonly state: GameState | null;
  readonly first: Action | null;
  readonly move: ActionType | null;
  readonly value: number;
  readonly cost: number;
}

interface OpenLine extends Line {
  readonly state: GameState;
}

interface Growth {
  readonly nodes: number;
  readonly children: readonly Line[];
}

interface Walk {
  readonly frontier: readonly OpenLine[];
  readonly best: Line;
  readonly nodes: number;
}

export interface SearchResult {
  readonly first: Action | null;
  readonly value: number;
  readonly nodes: number;
}

export interface RankedLine {
  readonly state: unknown;
  readonly move: ActionType | null;
  readonly value: number;
}

function valueState(state: GameState, seat: SeatIndex, weights: StyleWeights): number {
  if (state.winner === seat) return WIN_VALUE;
  return scoreGreedyValue(readPositionOfState(state, seat), weights);
}

type Apply = (outcome: RandomOutcome | null) => GameState;

function readApply(state: GameState, play: Play): Apply {
  return (outcome) =>
    settleVictory(play.apply({ outcome, at: SEARCH_MOMENT, revision: state.revision }));
}

function drawLine(line: OpenLine, apply: Apply, seat: SeatIndex, weights: StyleWeights): Line {
  const deck = line.state.decks.developmentCards;
  const cards = DEVELOPMENT_CARDS.filter((card) => readCount(deck, card) > 0);
  const total = cards.reduce((sum, card) => sum + readCount(deck, card), 0);
  const value = cards.reduce(
    (sum, card) =>
      sum +
      (readCount(deck, card) / total) * valueState(apply({ developmentCard: card }), seat, weights),
    0,
  );
  return { ...line, state: null, value, cost: cards.length };
}

function valueBeyondSight(
  state: GameState,
  seat: SeatIndex,
  action: Action,
  weights: StyleWeights,
): number {
  const view = viewStateAs(state, seat);
  return scoreGreedyValue(projectAction(view, readPosition(view), action, weights), weights);
}

function expandLine(
  line: OpenLine,
  action: Action,
  seat: SeatIndex,
  weights: StyleWeights,
): Line | null {
  const { state } = line;
  const play = prepareAction(state, seat, action);
  if (play.refusal !== null) return null;
  const apply = readApply(state, play);
  const first = line.first ?? action;
  if (action.type === 'buy-development-card')
    return drawLine({ ...line, first }, apply, seat, weights);
  const isBeyondSight = listTilesToReveal(state, action).length > 0;
  const next = isBeyondSight ? null : apply(null);
  if (next === null || next.pending.length > 0) {
    const value = valueBeyondSight(state, seat, action, weights);
    return { state: null, first, move: action.type, value, cost: 1 };
  }
  return { state: next, first, move: action.type, value: valueState(next, seat, weights), cost: 1 };
}

function growLines(view: SeatView, walk: Walk, weights: StyleWeights, budget: number): Growth {
  const seat = readOwnSeat(view);
  return walk.frontier.reduce<Growth>(
    (growth, line) => {
      const listed = line.first === null ? view.legalActions : listLegalActions(line.state, seat);
      return listed
        .filter((action) => SEARCHED_MOVES.has(action.type))
        .reduce<Growth>((inner, action) => {
          if (inner.nodes >= budget) return inner;
          const child = expandLine(line, action, seat, weights);
          if (child === null) return inner;
          return { nodes: inner.nodes + child.cost, children: [...inner.children, child] };
        }, growth);
    },
    { nodes: walk.nodes, children: [] },
  );
}

function isOpenLine<TLine extends RankedLine>(
  line: TLine,
): line is TLine & { readonly state: GameState } {
  return line.state !== null;
}

export function selectFrontier<TLine extends RankedLine>(
  children: readonly TLine[],
): (TLine & { readonly state: GameState })[] {
  const ranked = children.filter(isOpenLine).toSorted((left, right) => right.value - left.value);
  return ranked
    .filter((line, index) => ranked.findIndex((other) => other.move === line.move) === index)
    .slice(0, EXPERT_BEAM_WIDTH);
}

function keepHigher(best: Line, line: Line): Line {
  return line.value > best.value ? line : best;
}

// @FollowsBlueprint core-decision
export function searchOwnTurn(view: SeatView, style: BotStyle, budget: number): SearchResult {
  const weights = STYLE_WEIGHTS[style];
  const root = rebuildState(view);
  const start: OpenLine = {
    state: root,
    first: null,
    move: null,
    value: valueState(root, readOwnSeat(view), weights),
    cost: 0,
  };
  const end = Array.from({ length: EXPERT_DEPTH }).reduce<Walk>(
    (walk) => {
      const grown = growLines(view, walk, weights, budget);
      return {
        frontier: selectFrontier(grown.children),
        best: grown.children.reduce(keepHigher, walk.best),
        nodes: grown.nodes,
      };
    },
    { frontier: [start], best: start, nodes: 0 },
  );
  return { first: end.best.first, value: end.best.value, nodes: end.nodes };
}

export function readNodeBudget(view: SeatView): number {
  return view.phase === 'rush-live' ? EXPERT_RUSH_NODE_BUDGET : EXPERT_NODE_BUDGET;
}

export function isWinInReach(view: SeatView): boolean {
  return readPosition(view).victoryPoints + MOST_POINTS_IN_A_TURN >= view.settings.pointTarget;
}

function findWinningMove(view: SeatView, style: BotStyle): Action | null {
  // Stryker disable next-line ConditionalExpression: equivalent mutant, since a search out of reach of the target finds no win and only costs time
  if (!isWinInReach(view)) return null;
  const search = searchOwnTurn(view, style, readNodeBudget(view));
  return search.value >= WIN_VALUE ? search.first : null;
}

export function chooseExpertMove(view: SeatView, style: BotStyle, draw: RandomDraw): Action | null {
  if (isBuildingPhase(view)) {
    return (
      findWinningMove(view, style) ?? playBuildingPhase(view, style, draw, projectExpertAction)
    );
  }
  return choosePlannedOpening(view, draw) ?? chooseCasualMove(view, style, draw);
}
