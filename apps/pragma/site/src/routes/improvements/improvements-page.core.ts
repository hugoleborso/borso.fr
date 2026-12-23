/** @Feature improvements */

import { ApiError } from '../../lib/api.client';
import {
  DEFAULT_IMPROVEMENT_KIND,
  IMPROVEMENT_KINDS,
  IMPROVEMENT_STATUSES,
  type ImprovementKind,
  type ImprovementStatus,
  resolveImprovementStatus,
} from '@domain/improvement.core';
import type { ParseKeys } from 'i18next';

export {
  DEFAULT_IMPROVEMENT_KIND,
  IMPROVEMENT_KINDS,
  IMPROVEMENT_STATUSES,
  type ImprovementKind,
  type ImprovementStatus,
};

// @FollowsBlueprint core-label-key
const STATUS_LABEL_KEY = {
  idea: 'improvements.statusIdea',
  planned: 'improvements.statusPlanned',
  building: 'improvements.statusBuilding',
  shipped: 'improvements.statusShipped',
  declined: 'improvements.statusDeclined',
} as const satisfies Record<ImprovementStatus, ParseKeys>;

export function selectStatusLabelKey(status: ImprovementStatus): ParseKeys {
  return STATUS_LABEL_KEY[status];
}

// @FollowsBlueprint core-label-key
const KIND_LABEL_KEY = {
  idea: 'improvements.kindIdea',
  bug: 'improvements.kindBug',
} as const satisfies Record<ImprovementKind, ParseKeys>;

export function selectKindLabelKey(kind: ImprovementKind): ParseKeys {
  return KIND_LABEL_KEY[kind];
}

const KIND_BADGE_KEY = {
  idea: null,
  bug: 'improvements.kindBug',
} as const satisfies Record<ImprovementKind, ParseKeys | null>;

export function selectKindBadgeKey(kind: ImprovementKind): ParseKeys | null {
  return KIND_BADGE_KEY[kind];
}

export function readStatus(value: string): ImprovementStatus {
  return resolveImprovementStatus(value);
}

export type StatusFilter = ImprovementStatus | 'all' | 'open';

export const DEFAULT_STATUS_FILTER: StatusFilter = 'open';

const CLOSED_STATUSES: ReadonlySet<string> = new Set<ImprovementStatus>(['shipped', 'declined']);

export interface FilterableImprovement {
  readonly status: string;
}

export function filterByStatus<TImprovement extends FilterableImprovement>(
  improvements: readonly TImprovement[],
  filter: StatusFilter,
): TImprovement[] {
  if (filter === 'all') return [...improvements];
  if (filter === 'open') {
    return improvements.filter((improvement) => !CLOSED_STATUSES.has(improvement.status));
  }
  return improvements.filter((improvement) => improvement.status === filter);
}

export type DeletionEffect = 'keep-form' | 'clear-form';

// @FollowsBlueprint core-view-intent
export function selectImprovementDeletionEffect(
  selectedImprovementId: string | null,
  deletedImprovementId: string,
): DeletionEffect {
  return selectedImprovementId === deletedImprovementId ? 'clear-form' : 'keep-form';
}

const REFUSAL_KEY_BY_STATUS = new Map<number, ParseKeys>([
  [400, 'improvements.errorRefused'],
  [404, 'improvements.errorGone'],
]);

// @FollowsBlueprint core-label-key
export function selectRefusalKey(error: unknown): ParseKeys | null {
  return error instanceof ApiError ? (REFUSAL_KEY_BY_STATUS.get(error.status) ?? null) : null;
}

export const SAID_WHEN_REFUSAL_KNOWN = {
  isSaidByScreen: (error: unknown): boolean => selectRefusalKey(error) !== null,
} as const;
