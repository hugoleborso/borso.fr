import type {
  LiveEventsDto,
  RankedRunnerDto,
  StationDto,
  StationPassageDto,
} from '../../lib/race.types';
import {
  currentLoopIndex,
  type LoopTiming,
  measureLoopFromTopMs,
  loopStartMs,
} from './runner-splits.core';

export type LiveFeedKind = 'passage' | 'loop' | 'best-lap' | 'out' | 'did-not-start' | 'loop-start';

export type LiveAction = 'follow' | 'feed-alert' | 'sheet-alert' | 'punch';

export type LiveFailureKey = 'follow.failed' | 'push.failed';

export interface LiveFailures {
  readonly hasFollowFailed: boolean;
  readonly hasSheetAlertFailed: boolean;
  readonly isSheetOpen: boolean;
}

export function selectLiveFailureKey(
  latestAction: LiveAction,
  { hasFollowFailed, hasSheetAlertFailed, isSheetOpen }: LiveFailures,
): LiveFailureKey | null {
  if (latestAction === 'follow' && hasFollowFailed) return 'follow.failed';
  if (latestAction !== 'sheet-alert' || isSheetOpen) return null;
  return hasSheetAlertFailed ? 'push.failed' : null;
}

export interface LiveFeedEntry {
  readonly key: string;
  readonly at: string;
  readonly kind: LiveFeedKind;
  readonly runnerSlug: string | null;
  readonly runnerName: string;
  readonly loopIndex: number;
  readonly stationName: string;
  readonly durationMs: number;
}

export interface LiveFeedInputs {
  readonly timing: LoopTiming & { readonly endsAt: string };
  readonly nowMs: number;
  readonly ranked: readonly RankedRunnerDto[];
  readonly events: LiveEventsDto;
  readonly passages: readonly StationPassageDto[];
  readonly stations: readonly StationDto[];
  readonly fastestLap: readonly { readonly runnerSlug: string; readonly durationMs: number }[];
}

export const LIVE_FEED_LIMIT = 60;

const FIRST_LOOP_INDEX = 1;
const LOOPS_AFTER_THE_MISSED_ONE = 2;

type RunnerNames = ReadonlyMap<string, string>;

interface RunnerEvent {
  readonly runnerSlug: string;
  readonly at: string;
  readonly kind: LiveFeedKind;
  readonly loopIndex: number;
  readonly stationName: string;
  readonly durationMs: number;
}

function namedEntry(names: RunnerNames, event: RunnerEvent): readonly LiveFeedEntry[] {
  const runnerName = names.get(event.runnerSlug);
  if (runnerName === undefined) return [];
  return [
    {
      ...event,
      key: `${event.kind}-${event.runnerSlug}-${event.loopIndex}-${event.stationName}`,
      runnerName,
    },
  ];
}

function listPassageEntries(inputs: LiveFeedInputs, names: RunnerNames): readonly LiveFeedEntry[] {
  const nameByStationId = new Map(inputs.stations.map((station) => [station.id, station.name]));
  return inputs.passages.flatMap((passage) =>
    namedEntry(names, {
      runnerSlug: passage.runnerSlug,
      at: passage.passedAt,
      kind: 'passage',
      loopIndex: passage.loopIndex,
      stationName: nameByStationId.get(passage.stationId) ?? passage.stationId,
      durationMs: 0,
    }),
  );
}

function listLoopEntries(inputs: LiveFeedInputs, names: RunnerNames): readonly LiveFeedEntry[] {
  const recordHolders = new Map(inputs.fastestLap.map((lap) => [lap.runnerSlug, lap.durationMs]));
  return inputs.events.loopFinishes.flatMap((finish) => {
    const durationMs = measureLoopFromTopMs(inputs.timing, finish.loopIndex, finish.finishedAt);
    const isRecord = recordHolders.get(finish.runnerSlug) === durationMs;
    return namedEntry(names, {
      runnerSlug: finish.runnerSlug,
      at: finish.finishedAt,
      kind: isRecord ? 'best-lap' : 'loop',
      loopIndex: finish.loopIndex,
      stationName: '',
      durationMs,
    });
  });
}

function listDecidedOutEntries(
  inputs: LiveFeedInputs,
  names: RunnerNames,
): readonly LiveFeedEntry[] {
  return inputs.events.runnersOut.flatMap((out) =>
    namedEntry(names, {
      runnerSlug: out.runnerSlug,
      at: out.decidedAt,
      kind: 'out',
      loopIndex: out.outAtLoop + 1,
      stationName: '',
      durationMs: 0,
    }),
  );
}

function listDeducedOutEntries(
  inputs: LiveFeedInputs,
  names: RunnerNames,
): readonly LiveFeedEntry[] {
  const decidedSlugs = new Set(inputs.events.runnersOut.map((out) => out.runnerSlug));
  return inputs.ranked.flatMap((entry) => {
    if (entry.status.kind !== 'dnf') return [];
    if (decidedSlugs.has(entry.runner.slug)) return [];
    const missedLoop = entry.status.outAtLoop + 1;
    const atMs = loopStartMs(inputs.timing, entry.status.outAtLoop + LOOPS_AFTER_THE_MISSED_ONE);
    if (atMs > inputs.nowMs) return [];
    return namedEntry(names, {
      runnerSlug: entry.runner.slug,
      at: new Date(atMs).toISOString(),
      kind: entry.status.reason === 'did-not-start' ? 'did-not-start' : 'out',
      loopIndex: missedLoop,
      stationName: '',
      durationMs: 0,
    });
  });
}

function listLoopStartEntries(inputs: LiveFeedInputs): readonly LiveFeedEntry[] {
  const endMs = new Date(inputs.timing.endsAt).getTime();
  const lastLoop = currentLoopIndex(inputs.timing, inputs.nowMs);
  const starts: LiveFeedEntry[] = [];
  for (let loopIndex = FIRST_LOOP_INDEX; loopIndex <= lastLoop; loopIndex += 1) {
    const startMs = loopStartMs(inputs.timing, loopIndex);
    if (startMs > inputs.nowMs || startMs >= endMs) break;
    starts.push({
      key: `loop-start-${loopIndex}`,
      at: new Date(startMs).toISOString(),
      kind: 'loop-start',
      runnerSlug: null,
      runnerName: '',
      loopIndex,
      stationName: '',
      durationMs: 0,
    });
  }
  return starts;
}

function compareNewestFirst(left: LiveFeedEntry, right: LiveFeedEntry): number {
  const byTime = new Date(right.at).getTime() - new Date(left.at).getTime();
  if (byTime !== 0) return byTime;
  return left.key.localeCompare(right.key);
}

// @FollowsBlueprint core-view-projection
export function buildLiveFeed(inputs: LiveFeedInputs): readonly LiveFeedEntry[] {
  const names: RunnerNames = new Map(
    inputs.ranked.map((entry) => [entry.runner.slug, entry.runner.displayName]),
  );
  return [
    ...listPassageEntries(inputs, names),
    ...listLoopEntries(inputs, names),
    ...listDecidedOutEntries(inputs, names),
    ...listDeducedOutEntries(inputs, names),
    ...listLoopStartEntries(inputs),
  ]
    .toSorted(compareNewestFirst)
    .slice(0, LIVE_FEED_LIMIT);
}

export type LiveFeedFilter = 'all' | 'followed';

const FEED_FILTERS_WITH_FOLLOW: readonly LiveFeedFilter[] = ['all', 'followed'];
const FEED_FILTERS_WITHOUT_FOLLOW: readonly LiveFeedFilter[] = ['all'];

export function listLiveFeedFilters(canFollow: boolean): readonly LiveFeedFilter[] {
  return canFollow ? FEED_FILTERS_WITH_FOLLOW : FEED_FILTERS_WITHOUT_FOLLOW;
}

// @FollowsBlueprint core-view-intent
export function filterLiveFeed(
  entries: readonly LiveFeedEntry[],
  filter: LiveFeedFilter,
  followedSlugs: ReadonlySet<string | null>,
): readonly LiveFeedEntry[] {
  if (filter === 'all') return entries;
  return entries.filter((entry) => followedSlugs.has(entry.runnerSlug));
}
