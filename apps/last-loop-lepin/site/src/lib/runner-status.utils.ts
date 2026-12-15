import type { OutReasonDto, RankedRunnerDto, RunnerStatusDto } from './race.types';

export type RunnerStatusKind = 'in-race' | 'out';

// @FollowsBlueprint core-view-intent
export function selectRunnerStatusKind(status: RunnerStatusDto): RunnerStatusKind {
  return status.kind === 'dnf' ? 'out' : 'in-race';
}

export function selectRunnerStatusLoop(status: RunnerStatusDto): number {
  return status.kind === 'dnf' ? status.outAtLoop : status.lastLoop;
}

export function selectRunnerOutReason(status: RunnerStatusDto): OutReasonDto {
  return status.kind === 'dnf' ? status.reason : 'late';
}

export function countStandingRunners(ranked: readonly RankedRunnerDto[]): number {
  return ranked.filter((entry) => entry.status.kind !== 'dnf').length;
}
