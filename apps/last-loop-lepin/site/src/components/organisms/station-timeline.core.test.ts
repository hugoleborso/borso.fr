import { describe, expect, it } from 'vitest';
import type { RankedRunnerDto, RunnerStatusDto, StationPassageDto } from '../../lib/race.types';
import {
  buildStationTimeline,
  selectTimelineLoop,
  nameTimelineNode,
  listNamedTimelineNodes,
  hasRoomForEveryName,
  type MeasuredPoint,
  type StationTimelineInputs,
} from './station-timeline.core';

const STATIONS = [
  { id: 's2', name: 'Le Pont', distanceMeters: 1_900 },
  { id: 's1', name: 'Les Granges', distanceMeters: 900 },
];

function passage(stationId: string, loopIndex = 3, runnerSlug = 'camille'): StationPassageDto {
  return {
    editionSlug: 'lepin-2027',
    runnerSlug,
    loopIndex,
    stationId,
    passedAt: '2027-05-01T10:12:00.000Z',
    source: 'admin',
  };
}

function inputs(overrides: Partial<StationTimelineInputs> = {}): StationTimelineInputs {
  return {
    runnerSlug: 'camille',
    loopIndex: 3,
    loopStartedAt: '2027-05-01T10:00:00.000Z',
    loopFinishedAt: null,
    totalDistanceMeters: 6_500,
    stations: STATIONS,
    passages: [],
    ...overrides,
  };
}

function entry(status: RunnerStatusDto): RankedRunnerDto {
  return {
    runner: {
      editionSlug: 'lepin-2027',
      slug: 'camille',
      displayName: 'Camille',
      photoKey: null,
      bib: 17,
    },
    rank: 1,
    status,
    lastLoopDurationMs: null,
    lastFinishedAt: null,
  };
}

// @FollowsBlueprint test-pure-unit
describe('buildStationTimeline', () => {
  it('lists the start, the stations in course order and the finish', () => {
    const nodes = buildStationTimeline(inputs());
    expect(nodes.map((node) => [node.kind, node.name, node.distanceMeters])).toEqual([
      ['start', '', 0],
      ['station', 'Les Granges', 900],
      ['station', 'Le Pont', 1_900],
      ['finish', '', 6_500],
    ]);
  });

  it('marks the stations passed in this loop and the next one to reach', () => {
    const nodes = buildStationTimeline(
      inputs({ passages: [passage('s1'), passage('s2', 2), passage('s2', 3, 'lea')] }),
    );
    expect(nodes.map((node) => node.state)).toEqual(['passed', 'passed', 'next', 'ahead']);
  });

  it('marks every point passed once the loop is punched', () => {
    const nodes = buildStationTimeline(
      inputs({
        passages: [passage('s1'), passage('s2')],
        loopFinishedAt: '2027-05-01T10:48:00.000Z',
      }),
    );
    expect(nodes.every((node) => node.state === 'passed')).toBe(true);
  });
});

describe('selectTimelineLoop', () => {
  it('shows the loop being run by a runner on the course', () => {
    expect(selectTimelineLoop(entry({ kind: 'in-race', lastLoop: 2 }), 3)).toBe(3);
  });

  it('shows the finished loop of a runner resting at the corral', () => {
    expect(selectTimelineLoop(entry({ kind: 'in-race', lastLoop: 3 }), 3)).toBe(3);
  });

  it('shows the first loop before the start', () => {
    expect(selectTimelineLoop(entry({ kind: 'in-race', lastLoop: 0 }), 1)).toBe(1);
  });

  it('shows the loop a runner did not finish', () => {
    expect(selectTimelineLoop(entry({ kind: 'dnf', outAtLoop: 4, reason: 'late' }), 9)).toBe(5);
  });
});

function translate(key: string): string {
  return `t:${key}`;
}

describe('nameTimelineNode', () => {
  it('keeps a station name and translates the start and the finish', () => {
    expect(nameTimelineNode({ kind: 'station', name: 'Le Pont' }, translate)).toBe('Le Pont');
    expect(nameTimelineNode({ kind: 'start', name: '' }, translate)).toBe('t:timeline.start');
    expect(nameTimelineNode({ kind: 'finish', name: '' }, translate)).toBe('t:timeline.finish');
  });
});

describe('listNamedTimelineNodes', () => {
  it('names every point, and marks the one just passed and the next one', () => {
    const nodes = buildStationTimeline(inputs({ passages: [passage('s1')] }));
    const named = listNamedTimelineNodes(nodes, () => 'Bord');
    expect(named.map(({ node, name, isAroundRunner }) => [node.key, name, isAroundRunner])).toEqual(
      [
        ['start', 'Bord', false],
        ['s1', 'Les Granges', true],
        ['s2', 'Le Pont', true],
        ['finish', 'Bord', false],
      ],
    );
  });
});

function point(name: string, timeWidth = 0): MeasuredPoint {
  return { name, timeWidth, measure: (text) => text.length * 10 };
}

describe('hasRoomForEveryName', () => {
  it.each([
    ['words that fill the line with its gaps', [point('Pont'), point('Lac')], 74, true],
    ['words one pixel too wide with the gaps', [point('Pont'), point('Lac')], 73, false],
    ['the longest word of a name, alone on its line', [point('Col du Banchet')], 70, true],
    ['a longest word that has no room', [point('Col du Banchet')], 69, false],
    ['a time wider than the name', [point('Lac', 40)], 39, false],
    ['a time that has its room', [point('Lac', 40)], 40, true],
    ['a name on four lines', [point('aaaa bbbb cccc dddd')], 40, true],
    ['a name that needs five lines', [point('aaaa bbbb cccc dddd eeee')], 40, false],
    ['two words that share a line exactly', [point('aaaa bbbb cccc dddd eeee')], 90, true],
    ['two words one pixel too wide to share it', [point('aaaa bbbb cccc dddd eeee')], 89, false],
    ['a name that wraps after its hyphens', [point('aaaa-bbbb-cccc-dddd')], 50, true],
    ['a hard space, which never wraps', [point('Poste\u00A01')], 60, false],
    ['a hyphen that has no room', [point('aaaa-bbbb-cccc-dddd')], 49, false],
    [
      'the room left, shared between the points',
      [point('aaaa bbbb cccc dddd eeee'), point('aaaa')],
      184,
      true,
    ],
    [
      'the room left, one pixel short once shared',
      [point('aaaa bbbb cccc dddd eeee'), point('aaaa')],
      183,
      false,
    ],
  ])('weighs %s', (_case, points, width, hasRoom) => {
    expect(hasRoomForEveryName(points, { width, gap: 4 })).toBe(hasRoom);
  });
});
