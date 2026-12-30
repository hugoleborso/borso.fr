import type { RaceEditionDto, RankedRunnerDto, RunnerStatusDto } from '../../lib/race.types';
import { hasRead, type QueryRead } from '@borso/shared/query-cache/query-read';
import { countStandingRunners, selectRunnerStatusLoop } from '../../lib/runner-status.utils';
import { currentLoopIndex } from './runner-splits.core';

const MINUTES_TO_MS = 60_000;
const FIRST_LOOP_INDEX = 1;
const INSTANT_BEFORE_TOP_MS = 1;

export type SpectatorView = 'waiting' | 'racing';

// @FollowsBlueprint core-view-intent
export function selectSpectatorView(edition: RaceEditionDto | null): SpectatorView {
  if (edition === null) return 'waiting';
  if (edition.status === 'setup') return 'waiting';
  return 'racing';
}

export function isRaceOver(edition: RaceEditionDto, hasStandingsEnded: boolean): boolean {
  return edition.status === 'finished' || hasStandingsEnded;
}

export function hasEditionEnded(
  edition: Pick<RaceEditionDto, 'status' | 'endsAt'>,
  nowMs: number,
): boolean {
  return edition.status === 'finished' || nowMs >= new Date(edition.endsAt).getTime();
}

export function isEditionLive(
  edition: Pick<RaceEditionDto, 'status' | 'endsAt'> | null,
  nowMs: number,
): boolean {
  if (edition === null) return false;
  return edition.status === 'live' && !hasEditionEnded(edition, nowMs);
}

export function projectNextLoopBoundaryMs(edition: RaceEditionDto, nowMs: number): number {
  const startMs = new Date(edition.startsAt).getTime();
  const endMs = new Date(edition.endsAt).getTime();
  if (nowMs <= startMs) return startMs;
  if (nowMs >= endMs) return endMs;
  const intervalMs = edition.intervalMinutes * MINUTES_TO_MS;
  const elapsedIntervals = Math.floor((nowMs - startMs) / intervalMs);
  return startMs + (elapsedIntervals + 1) * intervalMs;
}

// @FollowsBlueprint core-decision
export function selectRaceClockMs(
  edition: RaceEditionDto,
  entries: readonly { readonly status: RunnerStatusDto }[],
  nowMs: number,
  isOver: boolean,
): number {
  if (!isOver) return nowMs;
  const finalLoop = Math.max(
    FIRST_LOOP_INDEX,
    ...entries.map((entry) => selectRunnerStatusLoop(entry.status)),
  );
  const closingTopMs =
    new Date(edition.startsAt).getTime() + finalLoop * edition.intervalMinutes * MINUTES_TO_MS;
  return Math.min(nowMs, closingTopMs - INSTANT_BEFORE_TOP_MS);
}

export function listUpcomingEditions(
  editions: readonly RaceEditionDto[],
): readonly RaceEditionDto[] {
  return editions
    .filter((edition) => edition.status === 'setup')
    .toSorted(
      (left, right) => new Date(left.startsAt).getTime() - new Date(right.startsAt).getTime(),
    );
}

export function listArchivedEditions(
  editions: readonly RaceEditionDto[],
): readonly RaceEditionDto[] {
  return editions
    .filter((edition) => edition.status === 'finished')
    .toSorted((left, right) => new Date(right.endsAt).getTime() - new Date(left.endsAt).getTime());
}

export function readCorrectionInstant(mostRecentCorrectionAt: string | null): Date | null {
  if (mostRecentCorrectionAt === null) return null;
  return new Date(mostRecentCorrectionAt);
}

export function selectRacingEdition(edition: RaceEditionDto | null): RaceEditionDto | null {
  if (selectSpectatorView(edition) !== 'racing') return null;
  return edition;
}

export function isShowingAnnouncement(
  hasReadEdition: boolean,
  edition: RaceEditionDto | null,
): boolean {
  if (!hasReadEdition) return false;
  return selectSpectatorView(edition) === 'waiting';
}

export interface RaceReadsView {
  readonly areRunnersRead: boolean;
  readonly isPositionRead: boolean;
  readonly isFeedRead: boolean;
}

export function describeRaceReads(
  standings: QueryRead<unknown>,
  positionReads: readonly QueryRead<unknown>[],
): RaceReadsView {
  const areRunnersRead = hasRead(standings);
  const isPositionRead = positionReads.every(hasRead);
  return { areRunnersRead, isPositionRead, isFeedRead: areRunnersRead && isPositionRead };
}

export interface RaceTickerFacts {
  readonly ranked: readonly RankedRunnerDto[];
  readonly raceClockMs: number;
  readonly isOver: boolean;
  readonly areRunnersRead: boolean;
}

export interface RaceTickerView {
  readonly loopIndex: number | null;
  readonly msUntilTop: number;
  readonly runnersInRace: number | null;
}

// @FollowsBlueprint core-view-projection
export function describeRaceTicker(
  edition: RaceEditionDto,
  { ranked, raceClockMs, isOver, areRunnersRead }: RaceTickerFacts,
): RaceTickerView {
  return {
    loopIndex: isOver && !areRunnersRead ? null : currentLoopIndex(edition, raceClockMs),
    msUntilTop: projectNextLoopBoundaryMs(edition, raceClockMs) - raceClockMs,
    runnersInRace: areRunnersRead ? countStandingRunners(ranked) : null,
  };
}
