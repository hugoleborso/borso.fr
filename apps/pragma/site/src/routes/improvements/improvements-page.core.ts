/** @Feature improvements */

import {
  DEFAULT_IMPROVEMENT_KIND,
  IMPROVEMENT_KINDS,
  IMPROVEMENT_STATUSES,
  type ImprovementKind,
  type ImprovementStatus,
  resolveImprovementStatus,
} from '@domain/improvement.core';
import type { ParseKeys } from 'i18next';
import type { ReadOutcome } from '../../lib/read-outcome.utils';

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

// @FollowsBlueprint core-projection
export function formatFilterLabel(label: string, count: number | null): string {
  return count === null ? label : `${label} (${count})`;
}

export type ImprovementsMessageKey = 'common.loading' | 'improvements.empty';

// @FollowsBlueprint core-message-selection
export function selectImprovementsMessageKey(
  outcome: ReadOutcome,
  visibleCount: number,
): ImprovementsMessageKey | null {
  if (outcome === 'loading') return 'common.loading';
  return outcome === 'read' && visibleCount === 0 ? 'improvements.empty' : null;
}
