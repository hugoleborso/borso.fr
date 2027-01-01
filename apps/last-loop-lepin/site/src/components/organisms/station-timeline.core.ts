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
  const lastPassedIndex = nodes.map((node) => node.passedAt !== null).lastIndexOf(true);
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

export interface NamedTimelineNode {
  readonly node: TimelineNode;
  readonly name: string;
  readonly isAroundRunner: boolean;
}

// @FollowsBlueprint core-view-projection
export function listNamedTimelineNodes(
  nodes: readonly TimelineNode[],
  translate: (key: TimelineEdgeNameKey) => string,
): readonly NamedTimelineNode[] {
  const lastPassedIndex = nodes.map((node) => node.passedAt !== null).lastIndexOf(true);
  return nodes.map((node, index) => ({
    node,
    name: nameTimelineNode(node, translate),
    isAroundRunner: index === lastPassedIndex || index === lastPassedIndex + 1,
  }));
}

export interface MeasuredPoint {
  readonly name: string;
  readonly timeWidth: number;
  readonly measure: (text: string) => number;
}

export interface TimelineLine {
  readonly width: number;
  readonly gap: number;
}

const MAXIMUM_NAME_LINES = 4;
const UNBREAKABLE_PART = /[^ -]*[ -]?/gu;

function listUnbreakableParts(name: string): readonly string[] {
  return [...name.matchAll(UNBREAKABLE_PART)].map(([part]) => part);
}

function measureNarrowestColumn({ name, timeWidth, measure }: MeasuredPoint): number {
  return Math.max(timeWidth, ...listUnbreakableParts(name).map((part) => measure(part.trimEnd())));
}

function countWrappedLines({ name, measure }: MeasuredPoint, columnWidth: number): number {
  let lines = 1;
  let line = '';
  for (const part of listUnbreakableParts(name)) {
    if (measure((line + part).trimEnd()) > columnWidth) {
      lines += 1;
      line = '';
    }
    line += part;
  }
  return lines;
}

// @FollowsBlueprint core-decision
export function hasRoomForEveryName(
  points: readonly MeasuredPoint[],
  { width, gap }: TimelineLine,
): boolean {
  const columns = points.map((point) => ({ point, narrowest: measureNarrowestColumn(point) }));
  const taken = columns.reduce((sum, { narrowest }) => sum + narrowest, gap * (points.length - 1));
  if (taken > width) return false;
  const share = (width - taken) / points.length;
  return columns.every(
    ({ point, narrowest }) => countWrappedLines(point, narrowest + share) <= MAXIMUM_NAME_LINES,
  );
}
