import type { Action } from '@domain/action.types';
import { showCardByFigure } from '@site/components/atoms/figure-icons.core';
import type { IconConcept, ShownConcept } from '@site/components/atoms/game-icons.core';
import {
  type BoardActionType,
  type BoardTarget,
  isBlockerMove,
  readReach,
} from './board-targets.core';

export type TargetLabelKey =
  | `board.target.${BoardActionType}`
  | 'board.target.move-pirate'
  | `board.second.${PairedPick}`
  | 'board.moveTo'
  | 'cancel';

export const PAIRED_PICKS = ['swap-number-tokens', 'free-promotions'] as const;
type PairedPick = (typeof PAIRED_PICKS)[number];

// @FollowsBlueprint core-label-key
function isPirateMove(action: Action): boolean {
  switch (action.type) {
    case 'move-blocker':
      return action.blocker === 'pirate';
    // Stryker disable next-line ConditionalExpression: equivalent mutant, dropping this branch returns undefined, which every caller reads as false.
    default:
      return false;
  }
}

export function readChoiceLabelKey(action: Action): TargetLabelKey {
  if (isPirateMove(action)) return 'board.target.move-pirate';
  const reach = readReach(action);
  return reach.kind === 'none' ? 'board.moveTo' : `board.target.${reach.type}`;
}

function readPairedPick(action: Action | undefined): PairedPick | null {
  if (action?.type !== 'play-progress-card') return null;
  const { kind } = action.card;
  return PAIRED_PICKS.find((paired) => paired === kind) ?? null;
}

export function readTargetLabelKey(target: BoardTarget): TargetLabelKey {
  if (target.role === 'move-in-progress') return 'cancel';
  const [first] = target.actions;
  if (target.role === 'move-destination') {
    const paired = readPairedPick(first);
    return paired === null ? 'board.moveTo' : `board.second.${paired}`;
  }
  return first === undefined ? `board.target.${target.labelType}` : readChoiceLabelKey(first);
}

export interface SecondStep {
  readonly concept: IconConcept;
  readonly labelKey: 'board.oneMore' | 'board.startMove';
}

export function readSecondStep(actions: readonly Action[]): SecondStep {
  return actions.some((action) => action.type === 'play-progress-card')
    ? { concept: 'ui.increase', labelKey: 'board.oneMore' }
    : { concept: 'action.move-defender', labelKey: 'board.startMove' };
}

export function readChoiceConcept(action: Action): ShownConcept {
  if (isBlockerMove(action)) return isPirateMove(action) ? 'piece.pirate' : 'piece.blocker';
  return action.type === 'play-progress-card'
    ? showCardByFigure(`progress-card.${action.card.kind}` as const)
    : `action.${action.type}`;
}
