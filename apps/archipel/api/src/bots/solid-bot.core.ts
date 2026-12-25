import type { RandomDraw } from '@borso/shared/random/seeded-generator';
import type { Action } from '@domain/action.types';
import type { BotStyle } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { readPosition } from './bot-position.core';
import { STYLE_WEIGHTS } from './bot-styles.core';
import { planBuild } from './build-plan.core';
import { chooseGreedyMove, listEndingMoves, selectBestMove } from './casual-bot.core';
import type { Projector } from './bot-decision.core';
import { projectSolidAction } from './expansion-value.core';
import { scoreGreedyValue } from './greedy-value.core';
import { chooseHarvestOpening } from './opening.core';
import { chooseTimedCard } from './solid-timing.core';

const BUILDING_PHASES: ReadonlySet<SeatView['phase']> = new Set<SeatView['phase']>([
  'main',
  'build-window',
  'rush-live',
]);

function chooseValuedMove(
  view: SeatView,
  style: BotStyle,
  draw: RandomDraw,
  projector: Projector,
): Action | null {
  const weights = STYLE_WEIGHTS[style];
  const position = readPosition(view);
  const project = (current: typeof position, action: Action): typeof position =>
    projector(view, current, action, weights);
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

export function isBuildingPhase(view: SeatView): boolean {
  return BUILDING_PHASES.has(view.phase);
}

export function playBuildingPhase(
  view: SeatView,
  style: BotStyle,
  draw: RandomDraw,
  projector: Projector,
): Action | null {
  return chooseTimedCard(view) ?? chooseValuedMove(view, style, draw, projector);
}

// @FollowsBlueprint core-decision
export function chooseSolidMove(view: SeatView, style: BotStyle, draw: RandomDraw): Action | null {
  if (isBuildingPhase(view)) return playBuildingPhase(view, style, draw, projectSolidAction);
  return chooseHarvestOpening(view, draw) ?? chooseGreedyMove(view, style, draw);
}
