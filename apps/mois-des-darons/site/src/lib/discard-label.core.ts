import type { TaskStatus } from '@domain/competition.types';

type DiscardReason = Extract<TaskStatus, { kind: 'discarded' }>['reason'];

const LABEL_KEY_BY_REASON = {
  refused: 'tasks.reason.refused',
  'no-points-vote': 'tasks.reason.no-points-vote',
} as const satisfies Readonly<Record<DiscardReason, string>>;

// @FollowsBlueprint core-label-key
export function selectDiscardLabelKey(
  reason: DiscardReason,
): (typeof LABEL_KEY_BY_REASON)[DiscardReason] {
  return LABEL_KEY_BY_REASON[reason];
}
