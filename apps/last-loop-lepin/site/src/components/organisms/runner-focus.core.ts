import type { SelfPunchClaimant } from '@domain/self-punch-authority.core';
import { formatCoveredKilometres } from '../../lib/formatters.utils';
import type {
  RaceEditionDto,
  RankedRunnerDto,
  StationDto,
  StationPassageDto,
} from '../../lib/race.types';
import { selectStanding } from '../../routes/runner-profile.core';
import {
  currentLoopIndex,
  type LoopArrival,
  loopStartMs,
  projectLoopArrival,
} from './runner-splits.core';
import {
  buildStationTimeline,
  selectTimelineLoop,
  type TimelineNode,
} from './station-timeline.core';

export interface RunnerFocus {
  readonly entry: RankedRunnerDto;
  readonly loopIndex: number;
  readonly nodes: readonly TimelineNode[];
  readonly arrival: LoopArrival | null;
}

export interface LoopFinish {
  readonly runnerSlug: string;
  readonly loopIndex: number;
  readonly finishedAt: string;
}

export interface RunnerFocusInputs {
  readonly edition: Pick<RaceEditionDto, 'startsAt' | 'intervalMinutes' | 'gpx'>;
  readonly entry: RankedRunnerDto;
  readonly stations: readonly StationDto[];
  readonly passages: readonly StationPassageDto[];
  readonly loopFinishes: readonly LoopFinish[];
  readonly nowMs: number;
}

export function listFollowedRunners(
  ranked: readonly RankedRunnerDto[],
  followedSlugs: ReadonlySet<string>,
): readonly RankedRunnerDto[] {
  return ranked.filter((entry) => followedSlugs.has(entry.runner.slug));
}

export function listRunnerNames(
  ranked: readonly RankedRunnerDto[],
  runnerSlugs: readonly string[],
): readonly string[] {
  return runnerSlugs.map(
    (slug) => ranked.find(({ runner }) => runner.slug === slug)?.runner.displayName ?? slug,
  );
}

export type FocusRankLabel =
  | { readonly key: 'live.focus.rank'; readonly rank: number }
  | { readonly key: 'live.focus.rank-first' }
  | { readonly key: 'live.focus.rank-tied' };

const FIRST_RANK = 1;

// @FollowsBlueprint core-decision
export function selectFocusRankLabel(rank: RankedRunnerDto['rank']): FocusRankLabel {
  if (rank === 'ex-aequo') return { key: 'live.focus.rank-tied' };
  if (rank === FIRST_RANK) return { key: 'live.focus.rank-first' };
  return { key: 'live.focus.rank', rank };
}

const WHERE_KEY_BY_STANDING = {
  'in-race': 'live.where.in-race',
  finisher: 'live.where.finisher',
  'did-not-finish': 'live.where.did-not-finish',
  'did-not-start': 'live.where.did-not-start',
} as const;

export type FocusWhereLabel =
  | { readonly key: 'live.focus.distance'; readonly kilometres: string }
  | {
      readonly key: (typeof WHERE_KEY_BY_STANDING)[keyof typeof WHERE_KEY_BY_STANDING];
      readonly loop: number;
    };

export interface FocusWhereInputs {
  readonly status: RankedRunnerDto['status'];
  readonly isRaceOver: boolean;
  readonly loopDistanceMetres: number;
  readonly loopFraction: number | null;
  readonly language: string;
}

// @FollowsBlueprint core-decision
export function selectFocusWhereLabel(inputs: FocusWhereInputs): FocusWhereLabel {
  if (inputs.loopFraction !== null) {
    return {
      key: 'live.focus.distance',
      kilometres: formatCoveredKilometres(
        inputs.loopDistanceMetres,
        inputs.loopFraction,
        inputs.language,
      ),
    };
  }
  const standing = selectStanding(inputs.status, inputs.isRaceOver);
  return { key: WHERE_KEY_BY_STANDING[standing.kind], loop: standing.loopIndex };
}

// @FollowsBlueprint core-decision
export function selectFocusedRunner(
  ranked: readonly RankedRunnerDto[],
  followedSlugs: ReadonlySet<string>,
  chosenSlug: string | null,
  ownSlug: string | null,
): RankedRunnerDto | null {
  const findBySlug = (slug: string | null) =>
    ranked.find((entry) => entry.runner.slug === slug) ?? null;
  const followed = listFollowedRunners(ranked, followedSlugs);
  return (
    findBySlug(chosenSlug) ??
    findBySlug(ownSlug) ??
    followed.find((entry) => entry.status.kind === 'in-race') ??
    followed[0] ??
    ranked[0] ??
    null
  );
}

// @FollowsBlueprint core-view-projection
export function buildRunnerFocus(inputs: RunnerFocusInputs): RunnerFocus {
  const { edition, entry } = inputs;
  const loopIndex = selectTimelineLoop(entry, currentLoopIndex(edition, inputs.nowMs));
  const finish = inputs.loopFinishes.find(
    (candidate) => candidate.runnerSlug === entry.runner.slug && candidate.loopIndex === loopIndex,
  );
  const nodes = buildStationTimeline({
    runnerSlug: entry.runner.slug,
    loopIndex,
    loopStartedAt: new Date(loopStartMs(edition, loopIndex)).toISOString(),
    loopFinishedAt: finish?.finishedAt ?? null,
    totalDistanceMeters: edition.gpx.distanceMeters,
    stations: inputs.stations,
    passages: inputs.passages,
  });
  return {
    entry,
    loopIndex,
    nodes,
    arrival: projectLoopArrival(edition, entry, inputs.nowMs),
  };
}

// @FollowsBlueprint core-view-intent
export function selectRunnerToPunch(
  ranked: readonly RankedRunnerDto[],
  focusedRunner: RankedRunnerDto | null,
  claimant: SelfPunchClaimant,
): RankedRunnerDto | null {
  if (claimant.isOrganiser) return focusedRunner;
  return ranked.find((entry) => entry.runner.slug === claimant.ownKey) ?? null;
}
