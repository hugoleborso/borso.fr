import type { Action } from '@domain/action.types';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { type BoardActionType, type BoardTarget, readReach } from './board-targets.core';

export type TargetLabelKey =
  | `board.target.${BoardActionType}`
  | 'board.target.move-pirate'
  | 'board.moveTo';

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

export function readTargetLabelKey(target: BoardTarget): TargetLabelKey {
  const [first] = target.actions;
  if (target.role === 'move-destination') return 'board.moveTo';
  return first === undefined ? `board.target.${target.labelType}` : readChoiceLabelKey(first);
}

export function readChoiceConcept(action: Action): IconConcept {
  return action.type === 'play-progress-card'
    ? `progress-card.${action.card.kind}`
    : `action.${action.type}`;
}
