import { describe, expect, it } from 'vitest';
import {
  buildImportCursorKey,
  buildImportProgress,
  canResumeImport,
  completeImport,
  EMPTY_IMPORT_CURSOR,
  type ImportCursor,
  isRefreshDue,
  listMonthsToRead,
  listRecentMonths,
  openNewestGap,
  parseImportCursors,
  recordMonthRead,
  recordPageRead,
  scheduleNextRefresh,
  selectShownImport,
  selectUsableCursor,
} from './import-cursor.core';

const NOW = new Date('2026-12-22T10:00:00.000Z');

function buildCursor(change: Partial<ImportCursor> = {}): ImportCursor {
  return {
    isComplete: true,
    readMonths: ['2026/11'],
    newestCreatedAt: 900,
    gaps: [],
    nextRefreshAt: 50,
    ...change,
  };
}

// @FollowsBlueprint test-pure-unit
describe('the stored cursors', () => {
  it('come back as written, one entry at a time', () => {
    const cursor = buildCursor({ gaps: [{ since: null, until: 5 }] });
    const stored = JSON.stringify({ 'lichess:ab': cursor, 'chesscom:ab': { readMonths: 3 } });
    expect(parseImportCursors(stored)).toEqual({ 'lichess:ab': cursor });
    expect(parseImportCursors(null)).toEqual({});
  });

  it('are kept per site and per player, whatever the case', () => {
    expect(buildImportCursorKey('lichess', 'InventedReader')).toBe('lichess:inventedreader');
  });

  it('start over when the games are gone, except for the date of the next refresh', () => {
    expect(selectUsableCursor(buildCursor(), true)).toEqual(buildCursor());
    expect(selectUsableCursor(buildCursor(), false)).toEqual({
      isComplete: false,
      readMonths: [],
      newestCreatedAt: null,
      gaps: [],
      nextRefreshAt: 50,
    });
    expect(selectUsableCursor(undefined, true)).toEqual({
      isComplete: false,
      readMonths: [],
      newestCreatedAt: null,
      gaps: [],
      nextRefreshAt: 0,
    });
  });
});

describe('canResumeImport', () => {
  it('is possible until everything is read', () => {
    expect(canResumeImport(EMPTY_IMPORT_CURSOR)).toBe(true);
    expect(canResumeImport(buildCursor())).toBe(false);
    expect(canResumeImport(buildCursor({ isComplete: false }))).toBe(true);
    expect(
      canResumeImport(
        buildCursor({ isComplete: false, readMonths: [], gaps: [{ since: null, until: 1 }] }),
      ),
    ).toBe(true);
  });

  it('ends with the import', () => {
    expect(completeImport(buildCursor({ isComplete: false }))).toEqual(buildCursor());
  });
});

describe('the refresh', () => {
  it('waits for the minutes it was given', () => {
    const cursor = scheduleNextRefresh(buildCursor(), NOW, 5);
    expect(cursor).toEqual(buildCursor({ nextRefreshAt: NOW.getTime() + 300_000 }));
    expect(isRefreshDue(cursor, new Date('2026-12-22T10:04:59.999Z'))).toBe(false);
    expect(isRefreshDue(cursor, new Date('2026-12-22T10:05:00.000Z'))).toBe(true);
  });

  it('reads the current month, and the one before during its first two days', () => {
    expect(listRecentMonths(NOW)).toEqual(['2026/12']);
    expect(listRecentMonths(new Date('2027-01-02T23:59:59.999Z'))).toEqual(['2027/01', '2026/12']);
    expect(listRecentMonths(new Date('2027-01-03T00:00:00.000Z'))).toEqual(['2027/01']);
  });
});

describe('the months of Chess.com', () => {
  it('are read once they are finished, never twice', () => {
    expect(listMonthsToRead(['2026/12', '2026/11', '2026/10'], buildCursor())).toEqual([
      '2026/12',
      '2026/10',
    ]);
    expect(recordMonthRead(buildCursor(), '2026/10', NOW).readMonths).toEqual([
      '2026/11',
      '2026/10',
    ]);
    expect(recordMonthRead(buildCursor(), '2026/11', NOW)).toEqual(buildCursor());
  });

  it('stay open while they run and two days after', () => {
    expect(recordMonthRead(buildCursor(), '2026/12', NOW)).toEqual(buildCursor());
    const late = new Date('2027-01-02T23:59:59.999Z');
    expect(recordMonthRead(buildCursor(), '2026/12', late)).toEqual(buildCursor());
    const closed = new Date('2027-01-03T00:00:00.000Z');
    expect(recordMonthRead(buildCursor(), '2026/12', closed).readMonths).toEqual([
      '2026/11',
      '2026/12',
    ]);
  });
});

describe('the pages of Lichess', () => {
  it('open on everything for a first import', () => {
    expect(openNewestGap(EMPTY_IMPORT_CURSOR).gaps).toEqual([{ since: null, until: null }]);
  });

  it('open after the newest game known, before what an earlier import left', () => {
    const cursor = buildCursor({
      gaps: [
        { since: 700, until: null },
        { since: null, until: 100 },
      ],
    });
    expect(openNewestGap(cursor).gaps).toEqual([
      { since: 901, until: null },
      { since: null, until: 100 },
    ]);
  });

  it('go on below the oldest game of a full page', () => {
    const cursor = buildCursor({
      isComplete: false,
      gaps: [
        { since: 901, until: null },
        { since: null, until: 100 },
      ],
    });
    expect(recordPageRead(cursor, [1200, 1100], 2)).toEqual({
      ...cursor,
      newestCreatedAt: 1200,
      gaps: [
        { since: 901, until: 1099 },
        { since: null, until: 100 },
      ],
    });
  });

  it('close the gap on a page that is not full, and the import with the last gap', () => {
    const cursor = buildCursor({ isComplete: false, gaps: [{ since: null, until: 100 }] });
    expect(recordPageRead(cursor, [90], 2)).toEqual(buildCursor());
    expect(
      recordPageRead({ ...EMPTY_IMPORT_CURSOR, gaps: [{ since: null, until: null }] }, [], 2),
    ).toEqual({ ...EMPTY_IMPORT_CURSOR, isComplete: true });
    expect(
      recordPageRead({ ...cursor, gaps: [...cursor.gaps, { since: 1, until: 2 }] }, [], 2),
    ).toEqual({ ...cursor, gaps: [{ since: 1, until: 2 }] });
  });
});

describe('selectShownImport', () => {
  const progress = { ...buildImportProgress('reader', 'running'), gameCount: 12 };

  it('starts from nothing', () => {
    expect(buildImportProgress('reader', 'running')).toEqual({
      playerName: 'reader',
      status: 'running',
      gameCount: 0,
      readSteps: 0,
      totalSteps: null,
      canResume: false,
    });
  });

  it('shows the progress of the name in the field', () => {
    expect(selectShownImport(progress, 'reader', undefined)).toBe(progress);
  });

  it('shows an idle import for another name, or before any import', () => {
    const idle = {
      playerName: 'other',
      status: 'idle',
      gameCount: 0,
      readSteps: 0,
      totalSteps: null,
      canResume: true,
    };
    expect(selectShownImport(progress, 'other', undefined)).toEqual(idle);
    expect(selectShownImport(null, 'other', buildCursor({ isComplete: false }))).toEqual(idle);
    expect(selectShownImport(null, 'other', buildCursor())).toEqual({
      ...idle,
      canResume: false,
    });
  });
});
