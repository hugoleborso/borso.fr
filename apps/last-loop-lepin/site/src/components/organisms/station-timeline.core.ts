import { orderStationsAlongTrack } from '@domain/station-passage.core';
import type { RankedRunnerDto, StationDto, StationPassageDto } from '../../lib/race.types';

export type TimelineNodeKind = 'start' | 'station' | 'finish';

export type TimelineNodeState = 'passed' | 'next' | 'ahead';

export interface TimelineNode {
  readonly key: string;
  readonly kind: TimelineNodeKind;
  readonly name: string;
  readonly distanceMeters: number;
  readonly passedAt: string | null;
  readonly state: TimelineNodeState;
}

export interface StationTimelineInputs {
  readonly runnerSlug: string;
  readonly loopIndex: number;
  readonly loopStartedAt: string;
  readonly loopFinishedAt: string | null;
  readonly totalDistanceMeters: number;
  readonly stations: readonly StationDto[];
  readonly passages: readonly StationPassageDto[];
}

const START_KEY = 'start';
const FINISH_KEY = 'finish';

interface UnstatedNode {
  readonly key: string;
  readonly kind: TimelineNodeKind;
  readonly name: string;
  readonly distanceMeters: number;
  readonly passedAt: string | null;
}

function stateOf(node: UnstatedNode, nextKey: string | undefined): TimelineNodeState {
  if (node.passedAt !== null) return 'passed';
  return node.key === nextKey ? 'next' : 'ahead';
}

// @FollowsBlueprint core-view-projection
export function buildStationTimeline(inputs: StationTimelineInputs): readonly TimelineNode[] {
  const passedAtByStationId = new Map(
    inputs.passages
      .filter(
        (passage) =>
          passage.runnerSlug === inputs.runnerSlug && passage.loopIndex === inputs.loopIndex,
      )
      .map((passage) => [passage.stationId, passage.passedAt]),
  );
  const nodes: readonly UnstatedNode[] = [
    { key: START_KEY, kind: 'start', name: '', distanceMeters: 0, passedAt: inputs.loopStartedAt },
    ...orderStationsAlongTrack(inputs.stations).map((station) => ({
      key: station.id,
      kind: 'station' as const,
      name: station.name,
      distanceMeters: station.distanceMeters,
      passedAt: passedAtByStationId.get(station.id) ?? null,
    })),
    {
      key: FINISH_KEY,
      kind: 'finish',
      name: '',
      distanceMeters: inputs.totalDistanceMeters,
      passedAt: inputs.loopFinishedAt,
    },
  ];
  const lastPassedIndex = nodes.findLastIndex((node) => node.passedAt !== null);
  const nextKey = nodes[lastPassedIndex + 1]?.key;
  return nodes.map((node) => ({ ...node, state: stateOf(node, nextKey) }));
}

// @FollowsBlueprint core-decision
export function selectTimelineLoop(entry: RankedRunnerDto, runningLoop: number): number {
  if (entry.status.kind === 'dnf') return entry.status.outAtLoop + 1;
  return Math.max(1, Math.min(entry.status.lastLoop + 1, runningLoop), entry.status.lastLoop);
}

const EDGE_NAME_KEY_BY_KIND = {
  start: 'timeline.start',
  finish: 'timeline.finish',
} as const;

export type TimelineEdgeNameKey =
  (typeof EDGE_NAME_KEY_BY_KIND)[keyof typeof EDGE_NAME_KEY_BY_KIND];

export function nameTimelineNode(
  node: Pick<TimelineNode, 'kind' | 'name'>,
  translate: (key: TimelineEdgeNameKey) => string,
): string {
  if (node.kind === 'station') return node.name;
  return translate(EDGE_NAME_KEY_BY_KIND[node.kind]);
}

export type TimelineNameReach = 'every-screen' | 'wide-screens' | 'screen-readers';

export interface NamedTimelineNode {
  readonly node: TimelineNode;
  readonly name: string;
  readonly reach: TimelineNameReach;
}

const PHONE_LINE_CHARACTERS = 44;
const WIDE_LINE_CHARACTERS = 74;
const MAXIMUM_NAME_LINES = 4;
const UNBREAKABLE_PART = /[^\s-]*[\s-]?/gu;

function listUnbreakableParts(name: string): readonly string[] {
  return [...name.matchAll(UNBREAKABLE_PART)].map(([part]) => part);
}

function measureLongestPart(name: string): number {
  return Math.max(...listUnbreakableParts(name).map((part) => part.trimEnd().length));
}

function countWrappedLines(name: string, lineCharacters: number): number {
  let lines = 1;
  let used = 0;
  for (const part of listUnbreakableParts(name)) {
    if (used + part.trimEnd().length > lineCharacters) {
      lines += 1;
      used = 0;
    }
    used += part.length;
  }
  return lines;
}

function hasRoomForNames(names: readonly string[], lineCharacters: number): boolean {
  const longestParts = names.map(measureLongestPart);
  const spare = lineCharacters - longestParts.reduce((sum, length) => sum + length, 0);
  if (spare < 0) return false;
  return names.every(
    (name) =>
      countWrappedLines(name, measureLongestPart(name) + spare / names.length) <=
      MAXIMUM_NAME_LINES,
  );
}

function selectCommonReach(names: readonly string[]): TimelineNameReach {
  if (hasRoomForNames(names, PHONE_LINE_CHARACTERS)) return 'every-screen';
  if (hasRoomForNames(names, WIDE_LINE_CHARACTERS)) return 'wide-screens';
  return 'screen-readers';
}

// @FollowsBlueprint core-view-projection
export function listNamedTimelineNodes(
  nodes: readonly TimelineNode[],
  translate: (key: TimelineEdgeNameKey) => string,
): readonly NamedTimelineNode[] {
  const named = nodes.map((node) => ({ node, name: nameTimelineNode(node, translate) }));
  const commonReach = selectCommonReach(named.map(({ name }) => name));
  const lastPassedIndex = nodes.findLastIndex((node) => node.passedAt !== null);
  return named.map(({ node, name }, index) => {
    const isAroundRunner = index === lastPassedIndex || index === lastPassedIndex + 1;
    return { node, name, reach: isAroundRunner ? 'every-screen' : commonReach };
  });
}
