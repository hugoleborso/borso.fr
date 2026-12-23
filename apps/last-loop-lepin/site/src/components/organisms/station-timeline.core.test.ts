import { describe, expect, it } from 'vitest';
import type { RankedRunnerDto, RunnerStatusDto, StationPassageDto } from '../../lib/race.types';
import {
  buildStationTimeline,
  selectTimelineLoop,
  nameTimelineNode,
  listNamedTimelineNodes,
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

function reachOfThirdOfFour(name: string): string | undefined {
  const nodes = buildStationTimeline(
    inputs({
      stations: [
        { id: 's1', name: 'Pont', distanceMeters: 900 },
        { id: 's2', name, distanceMeters: 1_900 },
      ],
    }),
  );
  return listNamedTimelineNodes(nodes, () => 'Bord').find((named) => named.name === name)?.reach;
}

describe('listNamedTimelineNodes', () => {
  it('names every point on every screen while the names have room', () => {
    const named = listNamedTimelineNodes(buildStationTimeline(inputs()), () => 'Bord');
    expect(named.map(({ name, reach }) => [name, reach])).toEqual([
      ['Bord', 'every-screen'],
      ['Les Granges', 'every-screen'],
      ['Le Pont', 'every-screen'],
      ['Bord', 'every-screen'],
    ]);
    expect(named.map(({ node }) => node.key)).toEqual(['start', 's1', 's2', 'finish']);
  });

  it('names the six points of a course of four stations on a phone', () => {
    const stations = ['Chapelle Saint-Alban de Montbel', 'Les Granges', 'Le Pont', 'La Plage'].map(
      (name, index) => ({ id: `s${index}`, name, distanceMeters: (index + 1) * 1_000 }),
    );
    const named = listNamedTimelineNodes(buildStationTimeline(inputs({ stations })), (key) =>
      key === 'timeline.start' ? 'Départ' : 'Arrivée',
    );
    expect(named.map(({ reach }) => reach)).toEqual(Array(6).fill('every-screen'));
  });

  it('keeps whole the point just passed and the next one when the others have no room', () => {
    const longName = 'x'.repeat(80);
    const stations = ['s1', 's2', 's3', 's4'].map((id, index) => ({
      id,
      name: longName,
      distanceMeters: (index + 1) * 1_000,
    }));
    const nodes = buildStationTimeline(
      inputs({ stations, passages: [passage('s1'), passage('s2')] }),
    );
    const named = listNamedTimelineNodes(nodes, () => 'Bord');
    expect(named.map(({ reach }) => reach)).toEqual([
      'screen-readers',
      'screen-readers',
      'every-screen',
      'every-screen',
      'screen-readers',
      'screen-readers',
    ]);
    expect(named[4]?.name).toBe(longName);
  });

  it.each([
    ['a word that takes the room the short names leave', 'a'.repeat(32), 'every-screen'],
    ['a word wider than that room on a phone', 'a'.repeat(33), 'wide-screens'],
    ['a word as wide as that room on a desktop', 'a'.repeat(62), 'wide-screens'],
    ['a word wider than that room on a desktop', 'a'.repeat(63), 'screen-readers'],
    ['four full lines', Array(4).fill('a'.repeat(32)).join(' '), 'every-screen'],
    ['five full lines', Array(5).fill('a'.repeat(62)).join(' '), 'screen-readers'],
    [
      'words that share a line with the spare room',
      Array(8).fill('aaaaa').join(' '),
      'every-screen',
    ],
    ['words that need five lines on a phone', Array(9).fill('aaaaa').join(' '), 'wide-screens'],
    [
      'a name that wraps after its hyphens',
      Array(4).fill('a'.repeat(31)).join('-'),
      'every-screen',
    ],
  ])('measures %s', (_case, name, reach) => {
    expect(reachOfThirdOfFour(name)).toBe(reach);
  });
});
