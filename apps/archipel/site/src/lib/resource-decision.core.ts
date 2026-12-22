import type { Action } from '@domain/action.types';
import { type HandCardCounts, RESOURCES, type Resource } from '@domain/board/board.types';
import { countCards } from '@domain/rules/hand.core';
import type { SeatView } from '@domain/views/seat-view.types';

export type ResourceDecisionKind = 'choose-gold' | 'choose-aqueduct-resource';

export interface ResourceDecision {
  readonly kind: ResourceDecisionKind;
  readonly required: number;
}

function isSameResources(left: HandCardCounts, right: HandCardCounts): boolean {
  return RESOURCES.every((resource) => (left[resource] ?? 0) === (right[resource] ?? 0));
}

// @FollowsBlueprint core-view-projection
export function selectResourceDecision(view: SeatView): ResourceDecision | null {
  for (const action of view.legalActions) {
    if (action.type === 'choose-gold') {
      return { kind: 'choose-gold', required: countCards(action.resources) };
    }
    if (action.type === 'choose-aqueduct-resource') {
      return { kind: 'choose-aqueduct-resource', required: 1 };
    }
  }
  return null;
}

function isPickOf(action: Action, picked: HandCardCounts): boolean {
  switch (action.type) {
    case 'choose-gold':
      return isSameResources(action.resources, picked);
    case 'choose-aqueduct-resource':
      return isSameResources({ [action.resource]: 1 }, picked);
    // Stryker disable next-line ConditionalExpression: equivalent mutant, dropping this branch returns undefined, which every caller reads as false.
    default:
      return false;
  }
}

export function findResourceDecisionAction(
  legalActions: readonly Action[],
  picked: HandCardCounts,
): Action | null {
  return legalActions.find((action) => isPickOf(action, picked)) ?? null;
}

export function pickResource(
  picked: HandCardCounts,
  resource: Resource,
  required: number,
): HandCardCounts {
  const isFull = countCards(picked) >= required;
  const base = isFull ? {} : picked;
  return { ...base, [resource]: (base[resource] ?? 0) + 1 };
}
