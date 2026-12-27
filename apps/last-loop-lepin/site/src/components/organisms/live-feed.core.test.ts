import { describe, expect, it } from 'vitest';
import type { RankedRunnerDto, RunnerStatusDto } from '../../lib/race.types';
import {
  buildLiveFeed,
  filterLiveFeed,
  LIVE_FEED_LIMIT,
  listLiveFeedFilters,
  type LiveFeedInputs,
  selectLiveFailureKey,
} from './live-feed.core';

const TIMING = {
  startsAt: '2027-05-01T08:00:00.000Z',
  endsAt: '2027-05-02T08:00:00.000Z',
  intervalMinutes: 60,
};

function runner(slug: string, status: RunnerStatusDto = { kind: 'in-race', lastLoop: 1 }) {
  const entry: RankedRunnerDto = {
    runner: {
      editionSlug: 'lepin-2027',
      slug,
      displayName: slug.toUpperCase(),
      photoKey: null,
      bib: 1,
    },
    rank: 1,
    status,
    lastLoopDurationMs: null,
    lastFinishedAt: null,
  };
  return entry;
}

function inputs(overrides: Partial<LiveFeedInputs> = {}): LiveFeedInputs {
  return {
    timing: TIMING,
    nowMs: new Date('2027-05-01T09:30:00.000Z').getTime(),
    ranked: [runner('lea'), runner('mathis')],
    events: { loopFinishes: [], runnersOut: [] },
    passages: [],
    stations: [{ id: 's3', name: 'La Plage', distanceMeters: 2_900 }],
    fastestLap: [],
    ...overrides,
  };
}

// @FollowsBlueprint test-pure-unit
describe('buildLiveFeed', () => {
  it('opens each loop that has started, newest first', () => {
    const opening = { kind: 'loop-start', runnerSlug: null, runnerName: '', stationName: '' };
    expect(buildLiveFeed(inputs())).toEqual([
      {
        ...opening,
        key: 'loop-start-2',
        at: '2027-05-01T09:00:00.000Z',
        loopIndex: 2,
        durationMs: 0,
      },
      {
        ...opening,
        key: 'loop-start-1',
        at: '2027-05-01T08:00:00.000Z',
        loopIndex: 1,
        durationMs: 0,
      },
    ]);
  });

  it('opens no loop before the race starts', () => {
    expect(
      buildLiveFeed(inputs({ nowMs: new Date('2027-05-01T07:59:59.999Z').getTime() })),
    ).toEqual([]);
  });

  it('opens a loop at the very millisecond it starts', () => {
    const feed = buildLiveFeed(inputs({ nowMs: new Date('2027-05-01T09:00:00.000Z').getTime() }));
    expect(feed.map((entry) => entry.loopIndex)).toEqual([2, 1]);
  });

  it('stops opening loops at the end of the race', () => {
    const feed = buildLiveFeed(
      inputs({
        timing: { ...TIMING, endsAt: '2027-05-01T09:00:00.000Z' },
        nowMs: new Date('2027-05-01T11:00:00.000Z').getTime(),
      }),
    );
    expect(feed.map((entry) => entry.loopIndex)).toEqual([1]);
  });

  it('names a passage by its station, and by its id when the station is gone', () => {
    const feed = buildLiveFeed(
      inputs({
        passages: [
          {
            editionSlug: 'lepin-2027',
            runnerSlug: 'lea',
            loopIndex: 2,
            stationId: 's3',
            passedAt: '2027-05-01T09:19:00.000Z',
            source: 'admin',
          },
          {
            editionSlug: 'lepin-2027',
            runnerSlug: 'lea',
            loopIndex: 2,
            stationId: 's9',
            passedAt: '2027-05-01T09:20:00.000Z',
            source: 'admin',
          },
        ],
      }),
    );
    expect(
      feed.slice(0, 2).map((entry) => [entry.kind, entry.runnerName, entry.stationName]),
    ).toEqual([
      ['passage', 'LEA', 's9'],
      ['passage', 'LEA', 'La Plage'],
    ]);
  });

  it('times each loop from its own start and marks the record lap', () => {
    const feed = buildLiveFeed(
      inputs({
        events: {
          loopFinishes: [
            { runnerSlug: 'lea', loopIndex: 1, finishedAt: '2027-05-01T08:50:00.000Z' },
            { runnerSlug: 'mathis', loopIndex: 1, finishedAt: '2027-05-01T08:36:00.000Z' },
          ],
          runnersOut: [],
        },
        fastestLap: [{ runnerSlug: 'mathis', durationMs: 36 * 60_000 }],
      }),
    );
    expect(feed.filter((entry) => entry.kind !== 'loop-start')).toEqual([
      {
        key: 'loop-lea-1-',
        at: '2027-05-01T08:50:00.000Z',
        kind: 'loop',
        runnerSlug: 'lea',
        runnerName: 'LEA',
        loopIndex: 1,
        stationName: '',
        durationMs: 50 * 60_000,
      },
      {
        key: 'best-lap-mathis-1-',
        at: '2027-05-01T08:36:00.000Z',
        kind: 'best-lap',
        runnerSlug: 'mathis',
        runnerName: 'MATHIS',
        loopIndex: 1,
        stationName: '',
        durationMs: 36 * 60_000,
      },
    ]);
  });

  it('lists an organiser DNF once, at the time it was decided', () => {
    const feed = buildLiveFeed(
      inputs({
        nowMs: new Date('2027-05-01T10:30:00.000Z').getTime(),
        ranked: [runner('ines', { kind: 'dnf', outAtLoop: 1, reason: 'manual' })],
        events: {
          loopFinishes: [],
          runnersOut: [
            {
              runnerSlug: 'ines',
              outAtLoop: 1,
              reason: 'manual',
              decidedAt: '2027-05-01T09:24:00.000Z',
            },
          ],
        },
      }),
    );
    expect(feed.filter((entry) => entry.kind !== 'loop-start')).toEqual([
      {
        key: 'out-ines-2-',
        at: '2027-05-01T09:24:00.000Z',
        kind: 'out',
        runnerSlug: 'ines',
        runnerName: 'INES',
        loopIndex: 2,
        stationName: '',
        durationMs: 0,
      },
    ]);
  });

  it('lists a late runner the server recorded once, at the time it was recorded', () => {
    const feed = buildLiveFeed(
      inputs({
        nowMs: new Date('2027-05-01T11:00:00.000Z').getTime(),
        ranked: [runner('zoe', { kind: 'dnf', outAtLoop: 1, reason: 'late' })],
        events: {
          loopFinishes: [],
          runnersOut: [
            {
              runnerSlug: 'zoe',
              outAtLoop: 1,
              reason: 'late',
              decidedAt: '2027-05-01T10:00:30.000Z',
            },
          ],
        },
      }),
    );
    expect(feed.filter((entry) => entry.kind !== 'loop-start')).toEqual([
      {
        key: 'out-zoe-2-',
        at: '2027-05-01T10:00:30.000Z',
        kind: 'out',
        runnerSlug: 'zoe',
        runnerName: 'ZOE',
        loopIndex: 2,
        stationName: '',
        durationMs: 0,
      },
    ]);
  });

  it('lists a late runner and a runner who did not start at the end of the loop they missed', () => {
    const feed = buildLiveFeed(
      inputs({
        nowMs: new Date('2027-05-01T10:00:00.000Z').getTime(),
        ranked: [
          runner('tom', { kind: 'dnf', outAtLoop: 0, reason: 'did-not-start' }),
          runner('zoe', { kind: 'dnf', outAtLoop: 1, reason: 'late' }),
          runner('max', { kind: 'dnf', outAtLoop: 3, reason: 'late' }),
        ],
      }),
    );
    expect(feed.filter((entry) => entry.kind !== 'loop-start')).toEqual([
      {
        key: 'out-zoe-2-',
        at: '2027-05-01T10:00:00.000Z',
        kind: 'out',
        runnerSlug: 'zoe',
        runnerName: 'ZOE',
        loopIndex: 2,
        stationName: '',
        durationMs: 0,
      },
      {
        key: 'did-not-start-tom-1-',
        at: '2027-05-01T09:00:00.000Z',
        kind: 'did-not-start',
        runnerSlug: 'tom',
        runnerName: 'TOM',
        loopIndex: 1,
        stationName: '',
        durationMs: 0,
      },
    ]);
  });

  it('skips an event of a runner the standings do not know', () => {
    const feed = buildLiveFeed(
      inputs({
        events: {
          loopFinishes: [
            { runnerSlug: 'ghost', loopIndex: 1, finishedAt: '2027-05-01T08:40:00.000Z' },
          ],
          runnersOut: [],
        },
      }),
    );
    expect(feed.map((entry) => entry.kind)).toEqual(['loop-start', 'loop-start']);
  });

  it('orders entries at the same instant by key, whatever order they arrive in', () => {
    const feed = buildLiveFeed(
      inputs({
        events: {
          loopFinishes: [
            { runnerSlug: 'mathis', loopIndex: 1, finishedAt: '2027-05-01T08:40:00.000Z' },
            { runnerSlug: 'lea', loopIndex: 1, finishedAt: '2027-05-01T08:40:00.000Z' },
          ],
          runnersOut: [],
        },
      }),
    );
    expect(feed.filter((entry) => entry.kind === 'loop').map((entry) => entry.runnerSlug)).toEqual([
      'lea',
      'mathis',
    ]);
  });

  it('keeps only the newest entries', () => {
    const finishes = Array.from({ length: LIVE_FEED_LIMIT + 5 }, (_unused, index) => ({
      runnerSlug: index % 2 === 0 ? 'lea' : 'mathis',
      loopIndex: index + 1,
      finishedAt: '2027-05-01T08:40:00.000Z',
    }));
    const feed = buildLiveFeed(inputs({ events: { loopFinishes: finishes, runnersOut: [] } }));
    expect(feed).toHaveLength(LIVE_FEED_LIMIT);
    expect(feed[0]?.kind).toBe('loop-start');
  });
});

describe('filterLiveFeed', () => {
  const feed = buildLiveFeed(
    inputs({
      events: {
        loopFinishes: [
          { runnerSlug: 'lea', loopIndex: 1, finishedAt: '2027-05-01T08:50:00.000Z' },
          { runnerSlug: 'mathis', loopIndex: 1, finishedAt: '2027-05-01T08:51:00.000Z' },
        ],
        runnersOut: [],
      },
    }),
  );

  it('keeps every entry for the whole feed', () => {
    expect(filterLiveFeed(feed, 'all', new Set())).toBe(feed);
  });

  it('keeps only the followed runners and drops loop openings', () => {
    expect(
      filterLiveFeed(feed, 'followed', new Set(['lea'])).map((entry) => entry.runnerSlug),
    ).toEqual(['lea']);
  });
});

// @FollowsBlueprint test-pure-unit
describe('listLiveFeedFilters', () => {
  it('offers the followed filter only where following is possible', () => {
    expect(listLiveFeedFilters(true)).toEqual(['all', 'followed']);
    expect(listLiveFeedFilters(false)).toEqual(['all']);
  });
});

describe('selectLiveFailureKey', () => {
  const everything = { hasFollowFailed: true, hasSheetAlertFailed: true, isSheetOpen: false };
  const nothing = { hasFollowFailed: false, hasSheetAlertFailed: false, isSheetOpen: false };

  it('says the failure of the latest action alone', () => {
    expect(selectLiveFailureKey('follow', everything)).toBe('follow.failed');
    expect(selectLiveFailureKey('sheet-alert', everything)).toBe('push.failed');
    expect(selectLiveFailureKey('feed-alert', everything)).toBeNull();
    expect(selectLiveFailureKey('punch', everything)).toBeNull();
  });

  it('says nothing when the latest action did not fail', () => {
    expect(selectLiveFailureKey('follow', { ...nothing, hasSheetAlertFailed: true })).toBeNull();
    expect(selectLiveFailureKey('sheet-alert', { ...nothing, hasFollowFailed: true })).toBeNull();
  });

  it('leaves the alerts to the sheet while it is open', () => {
    expect(selectLiveFailureKey('sheet-alert', { ...everything, isSheetOpen: true })).toBeNull();
  });
});
