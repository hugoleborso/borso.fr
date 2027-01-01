import { computeStandings } from '@domain/standings.core';
import type {
  RankedRunner,
  StandingsEdition,
  StandingsPunch,
  StandingsWithdrawal,
} from '@domain/standings.types';
import { currentLoopIndex } from '../components/organisms/runner-splits.core';
import { selectRaceClockMs } from '../components/organisms/spectator.core';
import { type NameSize, selectNameSize } from '../lib/name-size.utils';
import type {
  LiveEventsDto,
  RaceEditionDto,
  RankedRelayTeamDto,
  RankedRunnerDto,
  RunnerDto,
  StationPassageDto,
} from '../lib/race.types';
import { isAtReplayEnd, type ReplayBounds, replayFractionAt } from './replay-playback.core';

const MINUTES_TO_MS = 60_000;
const FIRST_LOOP_INDEX = 1;
const ARCHIVE_PATH_PREFIX = '/archives/';

export interface ReplayStandings {
  readonly ranked: readonly RankedRunnerDto[];
  readonly relayRanked: readonly RankedRelayTeamDto[];
  readonly fastestLap: readonly { readonly runnerSlug: string; readonly durationMs: number }[];
}

export interface ReplayInput {
  readonly edition: RaceEditionDto;
  readonly finalStandings: ReplayStandings;
  readonly events: LiveEventsDto;
}

export interface LoopStartMark {
  readonly key: string;
  readonly fraction: number;
  readonly loopIndex: number;
}

export interface EliminationMark {
  readonly key: string;
  readonly atMs: number;
  readonly fraction: number;
  readonly runnerName: string;
  readonly outAtLoop: number;
}

export interface ReplayMarks {
  readonly loopStarts: readonly LoopStartMark[];
  readonly eliminations: readonly EliminationMark[];
}

export type ReplayCaption =
  | { readonly key: 'archived-race.caption.start' }
  | { readonly key: 'archived-race.caption.out'; readonly name: string; readonly loop: number }
  | { readonly key: 'archived-race.caption.did-not-start'; readonly name: string }
  | {
      readonly key: 'archived-race.caption.finish';
      readonly name: string;
      readonly loop: number;
    }
  | {
      readonly key: 'archived-race.caption.finish-many';
      readonly count: number;
      readonly loop: number;
    };

export interface ReplayInstantLabel {
  readonly key: 'archived-race.loop-at' | 'archived-race.end-at';
  readonly loop: number;
  readonly clockMs: number;
  readonly caption: ReplayCaption;
}

export function composeArchivedRacePath(editionSlug: string): string {
  return `${ARCHIVE_PATH_PREFIX}${encodeURIComponent(editionSlug)}`;
}

function listFinalEntries(standings: ReplayStandings): readonly RankedRunnerDto[] {
  return [...standings.ranked, ...standings.relayRanked];
}

// @FollowsBlueprint core-decision
export function selectEditionAt(
  edition: RaceEditionDto,
  bounds: ReplayBounds,
  instantMs: number,
): RaceEditionDto {
  if (isAtReplayEnd(instantMs, bounds)) return edition;
  return { ...edition, status: 'live' };
}

// @FollowsBlueprint core-projection
export function selectReplayBounds(input: ReplayInput): ReplayBounds {
  const startMs = new Date(input.edition.startsAt).getTime();
  const endMs = selectRaceClockMs(
    input.edition,
    listFinalEntries(input.finalStandings),
    Number.POSITIVE_INFINITY,
    true,
  );
  return { startMs, endMs };
}

function intervalMsOf(edition: RaceEditionDto): number {
  return edition.intervalMinutes * MINUTES_TO_MS;
}

function eliminationInstantMs(
  input: ReplayInput,
  entry: RankedRunnerDto,
  outAtLoop: number,
): number {
  const decided = input.events.runnersOut.find(
    (runnerOut) => runnerOut.runnerSlug === entry.runner.slug,
  );
  if (decided !== undefined) return new Date(decided.decidedAt).getTime();
  const missedLoopClosesAfter = outAtLoop + FIRST_LOOP_INDEX;
  return (
    new Date(input.edition.startsAt).getTime() + missedLoopClosesAfter * intervalMsOf(input.edition)
  );
}

function listEliminationMarks(
  input: ReplayInput,
  bounds: ReplayBounds,
): readonly EliminationMark[] {
  return listFinalEntries(input.finalStandings)
    .flatMap((entry): readonly EliminationMark[] => {
      if (entry.status.kind !== 'dnf') return [];
      const outAtLoop = entry.status.outAtLoop;
      const atMs = Math.min(bounds.endMs, eliminationInstantMs(input, entry, outAtLoop));
      return [
        {
          key: `out-${entry.runner.slug}`,
          atMs,
          fraction: replayFractionAt(atMs, bounds),
          runnerName: entry.runner.displayName,
          outAtLoop,
        },
      ];
    })
    .sort((left, right) => left.atMs - right.atMs);
}

function listLoopStartMarks(input: ReplayInput, bounds: ReplayBounds): readonly LoopStartMark[] {
  const lastLoop = currentLoopIndex(input.edition, bounds.endMs);
  return Array.from({ length: lastLoop }, (_, offset) => {
    const loopIndex = offset + FIRST_LOOP_INDEX;
    const atMs = bounds.startMs + offset * intervalMsOf(input.edition);
    return { key: `loop-${loopIndex}`, fraction: replayFractionAt(atMs, bounds), loopIndex };
  });
}

// @FollowsBlueprint core-projection
export function projectReplayMarks(input: ReplayInput, bounds: ReplayBounds): ReplayMarks {
  return {
    loopStarts: listLoopStartMarks(input, bounds),
    eliminations: listEliminationMarks(input, bounds),
  };
}

function isAtOrBefore(moment: string, instantMs: number): boolean {
  return new Date(moment).getTime() <= instantMs;
}

export function selectEventsUpTo(events: LiveEventsDto, instantMs: number): LiveEventsDto {
  return {
    loopFinishes: events.loopFinishes.filter((finish) =>
      isAtOrBefore(finish.finishedAt, instantMs),
    ),
    runnersOut: events.runnersOut.filter((runnerOut) =>
      isAtOrBefore(runnerOut.decidedAt, instantMs),
    ),
  };
}

export function selectPassagesUpTo(
  passages: readonly StationPassageDto[],
  instantMs: number,
): readonly StationPassageDto[] {
  return passages.filter((passage) => isAtOrBefore(passage.passedAt, instantMs));
}

function toStandingsEdition(edition: RaceEditionDto): StandingsEdition {
  return {
    slug: edition.slug,
    startsAt: new Date(edition.startsAt),
    endsAt: new Date(edition.endsAt),
    intervalMinutes: edition.intervalMinutes,
    // Stryker disable next-line StringLiteral: equivalent mutant, computeStandings only compares the status with 'finished', so an empty status reads as live exactly like this one.
    status: 'live',
  };
}

function toStandingsPunches(events: LiveEventsDto): readonly StandingsPunch[] {
  return events.loopFinishes.map((finish) => ({
    runnerSlug: finish.runnerSlug,
    loopIndex: finish.loopIndex,
    finishedAt: new Date(finish.finishedAt),
    voidedAt: null,
    ranByAccountId: null,
  }));
}

function toStandingsWithdrawals(events: LiveEventsDto): readonly StandingsWithdrawal[] {
  return events.runnersOut.map((runnerOut) => ({
    runnerSlug: runnerOut.runnerSlug,
    outAtLoop: runnerOut.outAtLoop,
    reason: runnerOut.reason,
  }));
}

interface ReplayedRunner {
  readonly slug: string;
  readonly dto: RunnerDto;
  readonly relayRunnerName: string | null;
}

function toRankedRunnerDto(entry: RankedRunner<ReplayedRunner>): RankedRunnerDto {
  return {
    runner: entry.runner.dto,
    rank: entry.rank,
    status: entry.status,
    lastLoopDurationMs: entry.lastLoopDurationMs,
    lastFinishedAt: entry.lastFinishedAt?.toISOString() ?? null,
  };
}

function listReplayedRunners(standings: ReplayStandings): readonly ReplayedRunner[] {
  return [
    ...standings.ranked.map((entry) => ({
      slug: entry.runner.slug,
      dto: entry.runner,
      relayRunnerName: null,
    })),
    ...standings.relayRanked.map((team) => ({
      slug: team.runner.slug,
      dto: team.runner,
      relayRunnerName: team.currentRunnerName,
    })),
  ];
}

// @FollowsBlueprint core-projection
export function selectStandingsAt(
  input: ReplayInput,
  bounds: ReplayBounds,
  instantMs: number,
): ReplayStandings {
  if (isAtReplayEnd(instantMs, bounds)) return input.finalStandings;
  const relayRunnerSlugs = new Set(
    input.finalStandings.relayRanked.map((team) => team.runner.slug),
  );
  const happened = selectEventsUpTo(input.events, instantMs);
  const standings = computeStandings(
    toStandingsEdition(input.edition),
    listReplayedRunners(input.finalStandings),
    toStandingsPunches(happened),
    toStandingsWithdrawals(happened),
    new Date(instantMs),
    { relayRunnerSlugs, memberNamesByAccountId: new Map() },
  );
  return {
    ranked: standings.ranked.map(toRankedRunnerDto),
    relayRanked: standings.relayRanked.map((team) => ({
      ...toRankedRunnerDto(team),
      currentRunnerName: team.runner.relayRunnerName,
    })),
    fastestLap: standings.fastestLap,
  };
}

export function selectCaptionNameSize(caption: ReplayCaption): NameSize {
  return 'name' in caption ? selectNameSize(caption.name) : 'regular';
}

function describeFinish(standings: ReplayStandings): ReplayCaption | null {
  const finishers = standings.ranked.flatMap((entry) =>
    entry.status.kind === 'finisher'
      ? [{ name: entry.runner.displayName, lastLoop: entry.status.lastLoop }]
      : [],
  );
  const [first] = finishers;
  if (first === undefined) return null;
  if (finishers.length > 1) {
    return {
      key: 'archived-race.caption.finish-many',
      count: finishers.length,
      loop: first.lastLoop,
    };
  }
  return { key: 'archived-race.caption.finish', name: first.name, loop: first.lastLoop };
}

function describeLatestElimination(marks: ReplayMarks, instantMs: number): ReplayCaption {
  const latest = [...marks.eliminations].reverse().find((mark) => mark.atMs <= instantMs);
  if (latest === undefined) return { key: 'archived-race.caption.start' };
  if (latest.outAtLoop === 0) {
    return { key: 'archived-race.caption.did-not-start', name: latest.runnerName };
  }
  return { key: 'archived-race.caption.out', name: latest.runnerName, loop: latest.outAtLoop };
}

// @FollowsBlueprint core-projection
export function describeReplayInstant(
  input: ReplayInput,
  bounds: ReplayBounds,
  marks: ReplayMarks,
  instantMs: number,
): ReplayInstantLabel {
  const loop = currentLoopIndex(input.edition, instantMs);
  const latestElimination = describeLatestElimination(marks, instantMs);
  if (!isAtReplayEnd(instantMs, bounds)) {
    return { key: 'archived-race.loop-at', loop, clockMs: instantMs, caption: latestElimination };
  }
  return {
    key: 'archived-race.end-at',
    loop,
    clockMs: instantMs,
    caption: describeFinish(input.finalStandings) ?? latestElimination,
  };
}
