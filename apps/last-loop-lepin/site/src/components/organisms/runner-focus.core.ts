import type {
  RaceEditionDto,
  RankedRunnerDto,
  StationDto,
  StationPassageDto,
} from '../../lib/race.types';
import {
  currentLoopIndex,
  type LoopArrival,
  loopStartMs,
  projectLoopArrival,
} from './runner-splits.core';
import {
  buildStationTimeline,
  selectNextNode,
  selectTimelineLoop,
  type TimelineNode,
} from './station-timeline.core';

export interface RunnerFocus {
  readonly entry: RankedRunnerDto;
  readonly loopIndex: number;
  readonly nodes: readonly TimelineNode[];
  readonly nextNode: TimelineNode | null;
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
    nextNode: selectNextNode(nodes),
    arrival: projectLoopArrival(edition, entry, inputs.nowMs),
  };
}
