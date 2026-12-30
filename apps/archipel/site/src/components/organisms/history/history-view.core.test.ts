import type { HistoryEntry } from '@site/lib/history/history.queries';
import { describe, expect, it } from 'vitest';
import { describeHistoryScreen, listHistoryRows, selectNextModeFilter } from './history-view.core';

function entry(code: string, overrides: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    code,
    status: 'finished',
    mode: 'classic',
    expansions: [],
    pointTarget: 10,
    startedAt: '2026-12-20T21:10:00.000Z',
    finishedAt: '2026-12-20T21:52:00.000Z',
    groupId: null,
    ownSeat: 0,
    winner: 0,
    seats: [
      { seat: 0, kind: 'human', nickname: 'Ada', colour: 'red', botLevel: null, points: 10 },
      { seat: 1, kind: 'human', nickname: 'Bob', colour: 'blue', botLevel: null, points: 6 },
    ],
    ...overrides,
  };
}

const SOLO = entry('SOLO', {
  seats: [
    { seat: 0, kind: 'human', nickname: 'Ada', colour: 'red', botLevel: null, points: 10 },
    { seat: 1, kind: 'bot', nickname: '', colour: 'blue', botLevel: 'casual', points: 4 },
  ],
});
const GROUPED = entry('GROUP', { groupId: 'g1', mode: 'rush' });
const PAGES = [{ games: [entry('PLAIN'), SOLO] }, { games: [GROUPED] }];

// @FollowsBlueprint test-pure-unit
describe('the rows the history screen lists', () => {
  it('lists every page in order on the first tab', () => {
    expect(listHistoryRows(PAGES, 'all', 'all').map((row) => row.code)).toStrictEqual([
      'PLAIN',
      'SOLO',
      'GROUP',
    ]);
  });

  it('keeps group games on the groups tab and games against bots alone on the solo tab', () => {
    expect(listHistoryRows(PAGES, 'groups', 'all').map((row) => row.code)).toStrictEqual(['GROUP']);
    expect(listHistoryRows(PAGES, 'solo', 'all').map((row) => row.code)).toStrictEqual(['SOLO']);
  });

  it('keeps one mode when the filter names it', () => {
    expect(listHistoryRows(PAGES, 'all', 'rush').map((row) => row.code)).toStrictEqual(['GROUP']);
    expect(listHistoryRows(PAGES, 'all', 'classic')).toHaveLength(2);
  });

  it('cycles the mode filter through every mode and back', () => {
    expect(selectNextModeFilter('all')).toBe('classic');
    expect(selectNextModeFilter('classic')).toBe('rush');
    expect(selectNextModeFilter('rush')).toBe('all');
  });
});

describe('what the history screen shows', () => {
  const NOTHING_FAILED = { isLoadingError: false, isFetchNextPageError: false };
  const describePages = (pages: typeof PAGES | undefined, tab: 'all' | 'groups' = 'all') =>
    describeHistoryScreen({
      history: { data: pages && { pages }, ...NOTHING_FAILED },
      tab,
      mode: 'all',
    });

  it('lists the rows of the tab', () => {
    expect(describePages(PAGES, 'groups')).toStrictEqual({
      rows: [GROUPED],
      isFailureShown: false,
      isNoGameNoted: false,
    });
  });

  it('notes that there is no game once the history is read, not before', () => {
    expect(describePages([]).isNoGameNoted).toBe(true);
    expect(describePages(undefined)).toStrictEqual({
      rows: [],
      isFailureShown: false,
      isNoGameNoted: false,
    });
  });

  it('says so when the first page or the next one could not be read', () => {
    const facts = { tab: 'all', mode: 'all' } as const;
    const unread = { data: undefined, ...NOTHING_FAILED, isLoadingError: true };
    const cut = { data: { pages: PAGES }, ...NOTHING_FAILED, isFetchNextPageError: true };
    expect(describeHistoryScreen({ ...facts, history: unread }).isFailureShown).toBe(true);
    expect(describeHistoryScreen({ ...facts, history: cut })).toMatchObject({
      isFailureShown: true,
      isNoGameNoted: false,
    });
  });
});
