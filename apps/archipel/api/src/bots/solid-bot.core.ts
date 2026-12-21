import type { RandomDraw } from '@borso/shared/random/seeded-generator';
import type { Action } from '@domain/action.types';
import type { BotStyle } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { readPosition } from './bot-position.core';
import { STYLE_WEIGHTS } from './bot-styles.core';
import { planBuild } from './build-plan.core';
import { chooseCasualMove, listEndingMoves, selectBestMove } from './casual-bot.core';
import { projectSolidAction } from './expansion-value.core';
import { scoreGreedyValue } from './greedy-value.core';
import { chooseTimedCard } from './solid-timing.core';

export const BUILDING_PHASES: ReadonlySet<SeatView['phase']> = new Set<SeatView['phase']>([
  'main',
  'build-window',
  'rush-live',
]);

function chooseValuedMove(view: SeatView, style: BotStyle, draw: RandomDraw): Action | null {
  const weights = STYLE_WEIGHTS[style];
  const position = readPosition(view);
  const project = (current: typeof position, action: Action): typeof position =>
    projectSolidAction(view, current, action, weights);
  const baseline = scoreGreedyValue(position, weights);
  const single = selectBestMove(
    view.legalActions,
    (action) => scoreGreedyValue(project(position, action), weights),
    draw,
  );
  const plan = planBuild(view, position, weights, project);
  const singleValue = single?.value ?? baseline;
  // Stryker disable next-line EqualityOperator: equivalent mutant, since a plan worth exactly the best single move or the position is a tie no priced build reaches
  if (plan !== undefined && plan.value > Math.max(singleValue, baseline)) {
    return plan.first;
  }
  // Stryker disable next-line EqualityOperator: equivalent mutant, since a move worth exactly the position is a tie no listed move reaches
  if (single !== undefined && single.value > baseline) return single.action;
  return listEndingMoves(view)[0] ?? null;
}

// @FollowsBlueprint core-decision
export function chooseSolidMove(view: SeatView, style: BotStyle, draw: RandomDraw): Action | null {
  if (!BUILDING_PHASES.has(view.phase)) return chooseCasualMove(view, style, draw);
  return chooseTimedCard(view) ?? chooseValuedMove(view, style, draw);
}
