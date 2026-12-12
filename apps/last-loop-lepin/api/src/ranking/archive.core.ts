import type { LoopPunch, ManualDidNotFinish } from '../punch/punch.types';
import type { RankedRunner, RunnerStatus, Standings } from './ranking.types';

export const ARCHIVE_PODIUM_SIZE = 5;

export interface ArchivedEditionSummary {
  readonly podium: readonly RankedRunner[];
  readonly loopCount: number;
  readonly starterCount: number;
  readonly inRaceCount: number;
}

export interface PublicLoopFinish {
  readonly runnerSlug: string;
  readonly loopIndex: number;
  readonly finishedAt: Date;
}

export interface PublicRunnerOut {
  readonly runnerSlug: string;
  readonly outAtLoop: number;
  readonly reason: ManualDidNotFinish['reason'];
  readonly decidedAt: Date;
}

export interface LiveEvents {
  readonly loopFinishes: readonly PublicLoopFinish[];
  readonly runnersOut: readonly PublicRunnerOut[];
}

function loopReachedBy(status: RunnerStatus): number {
  return status.kind === 'in-race' ? status.lastLoop : status.outAtLoop;
}

function hasStarted(entry: RankedRunner): boolean {
  // Stryker disable next-line ConditionalExpression,StringLiteral: equivalent mutant, an in-race status carries no reason, so the reason check alone already counts it as started.
  return entry.status.kind === 'in-race' || entry.status.reason !== 'did-not-start';
}

// @FollowsBlueprint core-view-projection
export function summariseArchivedEdition(standings: Standings): ArchivedEditionSummary {
  return {
    podium: standings.ranked.slice(0, ARCHIVE_PODIUM_SIZE),
    loopCount: Math.max(0, ...standings.ranked.map((entry) => loopReachedBy(entry.status))),
    starterCount: standings.ranked.filter(hasStarted).length,
    inRaceCount: standings.ranked.filter((entry) => entry.status.kind === 'in-race').length,
  };
}

// @FollowsBlueprint core-view-projection
export function buildLiveEvents(
  punches: readonly LoopPunch[],
  manualOuts: readonly ManualDidNotFinish[],
): LiveEvents {
  return {
    loopFinishes: punches
      .filter((punch) => punch.voidedAt === null)
      .map((punch) => ({
        runnerSlug: punch.runnerSlug,
        loopIndex: punch.loopIndex,
        finishedAt: punch.finishedAt,
      })),
    runnersOut: manualOuts.map((manualOut) => ({
      runnerSlug: manualOut.runnerSlug,
      outAtLoop: manualOut.outAtLoop,
      reason: manualOut.reason,
      decidedAt: manualOut.decidedAt,
    })),
  };
}
