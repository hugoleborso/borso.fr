import type { RankedRunnerDto } from '../../lib/race.types';
import { selectRunnerOutReason } from '../../lib/runner-status.utils';

const AUTOMATIC_OUT_REASON = 'late';

export interface DidNotFinishLists {
  readonly awaitingConfirmation: readonly RankedRunnerDto[];
  readonly allOut: readonly RankedRunnerDto[];
  readonly stillRunning: readonly RankedRunnerDto[];
}

// @FollowsBlueprint core-view-projection
export function splitByDidNotFinish(ranked: readonly RankedRunnerDto[]): DidNotFinishLists {
  const allOut = ranked.filter((entry) => entry.status.kind === 'dnf');
  return {
    awaitingConfirmation: allOut.filter(
      (entry) => selectRunnerOutReason(entry.status) === AUTOMATIC_OUT_REASON,
    ),
    allOut,
    stillRunning: ranked.filter((entry) => entry.status.kind === 'in-race'),
  };
}

export function selectOutAtLoop(entry: RankedRunnerDto): number {
  if (entry.status.kind === 'dnf') return entry.status.outAtLoop;
  return entry.status.lastLoop;
}

export function selectMissedLoop(entry: RankedRunnerDto): number {
  return selectOutAtLoop(entry) + 1;
}

const REASON_KEY_BY_REASON = {
  manual: 'admin.did-not-finish.reason-manual',
  late: 'admin.did-not-finish.reason-late',
  'did-not-start': 'admin.did-not-finish.reason-did-not-start',
} as const;

export function selectOutReasonKey(
  entry: RankedRunnerDto,
): (typeof REASON_KEY_BY_REASON)[keyof typeof REASON_KEY_BY_REASON] {
  if (entry.status.kind !== 'dnf') return REASON_KEY_BY_REASON.late;
  return REASON_KEY_BY_REASON[entry.status.reason];
}

export type DidNotFinishView = 'pending' | 'out' | 'in-race';

export interface DidNotFinishPanelView {
  readonly totals: Readonly<Record<DidNotFinishView, number>>;
  readonly shown: readonly RankedRunnerDto[];
  readonly isEmptyNoteShown: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeDidNotFinishPanel(
  ranked: readonly RankedRunnerDto[],
  view: DidNotFinishView,
  isFinishPrompted: boolean,
): DidNotFinishPanelView {
  const lists = splitByDidNotFinish(ranked);
  const shown = {
    pending: lists.awaitingConfirmation,
    out: lists.allOut,
    'in-race': lists.stillRunning,
  }[view];
  const isSaidByPrompt = view === 'in-race' && isFinishPrompted;
  return {
    totals: {
      pending: lists.awaitingConfirmation.length,
      out: lists.allOut.length,
      'in-race': lists.stillRunning.length,
    },
    shown,
    isEmptyNoteShown: shown.length === 0 && !isSaidByPrompt,
  };
}
