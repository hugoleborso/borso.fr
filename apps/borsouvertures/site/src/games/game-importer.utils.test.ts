import { describe, expect, it } from 'vitest';
import type { GameImportProgress } from './game-import.types';
import { createGameImporter, type GameImporterOptions } from './game-importer.utils';
import type { GameCandidate } from './game-site.types';
import { buildPlayedGame } from './games.test-utils';
import { EMPTY_IMPORT_CURSOR, type ImportCursor } from './import-cursor.core';
import type { GameSite } from './played-game.types';

const NOW = new Date('2026-12-22T10:00:00.000Z');
const IN_FIVE_MINUTES = NOW.getTime() + 300_000;
const IN_ONE_HOUR = NOW.getTime() + 3_600_000;

interface SeenByTheImporter {
  progress: GameImportProgress[];
  storedIds: string[];
  failures: string[];
  errors: unknown[];
  requests: string[];
  yieldCount: number;
}

async function settle(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function buildCandidates(...ids: string[]): GameCandidate[] {
  return [...ids.map((id) => () => buildPlayedGame({ id })), () => null];
}

function buildImporter(change: Partial<GameImporterOptions> = {}) {
  const names: Record<GameSite, string> = { chesscom: 'reader', lichess: '' };
  const cursors: Record<string, ImportCursor> = {};
  const seen: SeenByTheImporter = {
    progress: [],
    storedIds: [],
    failures: [],
    errors: [],
    requests: [],
    yieldCount: 0,
  };
  const importer = createGameImporter({
    lichessPageSize: 2,
    requests: { run: async (job) => await job() },
    readNow: () => NOW,
    readPlayerName: (site) => names[site],
    loadCursor: async (site, playerName) =>
      await Promise.resolve(cursors[`${site}:${playerName}`] ?? EMPTY_IMPORT_CURSOR),
    writeCursor: (site, playerName, cursor) => {
      cursors[`${site}:${playerName}`] = cursor;
    },
    readChesscomMonths: async (playerName) => {
      seen.requests.push(`months of ${playerName}`);
      return await Promise.resolve({
        outcome: 'read' as const,
        value: ['2026/12', '2026/11', '2026/10'],
      });
    },
    readChesscomMonth: async (playerName, month) => {
      seen.requests.push(`${month} of ${playerName}`);
      return await Promise.resolve({
        outcome: 'read' as const,
        value: { kind: 'listed' as const, candidates: buildCandidates(`${month} a`, `${month} b`) },
      });
    },
    readLichessPage: async (playerName, range) => {
      seen.requests.push(`${range.since} to ${range.until} of ${playerName}`);
      return await Promise.resolve({
        outcome: 'read' as const,
        value: { candidates: [], createdAts: [] },
      });
    },
    storeGames: async (_playerName, games) => {
      seen.storedIds.push(...games.map((game) => game.id));
      return await Promise.resolve('stored' as const);
    },
    yieldToScreen: async () => {
      seen.yieldCount += 1;
      await Promise.resolve();
    },
    publish: (_site, progress) => {
      seen.progress.push(progress);
    },
    reportFailure: (site, status) => {
      seen.failures.push(`${site} ${status}`);
    },
    reportError: (error) => {
      seen.errors.push(error);
    },
    ...change,
  });
  return { importer, names, cursors, seen };
}

function describeProgress(progress: readonly GameImportProgress[]): string[] {
  return progress.map(
    ({ playerName, status, gameCount, readSteps, totalSteps }) =>
      `${playerName} ${status} ${gameCount} games ${readSteps}/${totalSteps}`,
  );
}

// @FollowsBlueprint test-pure-unit
describe('an import from Chess.com', () => {
  it('reads every month newest first, stores as it goes, and remembers the finished ones', async () => {
    const { importer, cursors, seen } = buildImporter();
    await importer.start('chesscom');
    expect(seen.requests).toEqual([
      'months of reader',
      '2026/12 of reader',
      '2026/11 of reader',
      '2026/10 of reader',
    ]);
    expect(seen.storedIds).toEqual([
      '2026/12 a',
      '2026/12 b',
      '2026/11 a',
      '2026/11 b',
      '2026/10 a',
      '2026/10 b',
    ]);
    expect(describeProgress(seen.progress)).toEqual([
      'reader running 0 games 0/null',
      'reader running 2 games 1/3',
      'reader running 4 games 2/3',
      'reader running 6 games 3/3',
      'reader imported 6 games 3/3',
    ]);
    expect(seen.progress.at(-1)?.canResume).toBe(false);
    expect(seen.yieldCount).toBe(9);
    expect(cursors['chesscom:reader']).toEqual({
      isComplete: true,
      readMonths: ['2026/11', '2026/10'],
      newestCreatedAt: null,
      gaps: [],
      nextRefreshAt: IN_FIVE_MINUTES,
    });
    expect([seen.failures, seen.errors]).toEqual([[], []]);
  });

  it('reads only the current month the next time', async () => {
    const { importer, seen } = buildImporter();
    await importer.start('chesscom');
    seen.requests.length = 0;
    await importer.start('chesscom');
    expect(seen.requests).toEqual(['months of reader', '2026/12 of reader']);
  });

  it('stops on a refusal, keeps what it has, reports it and resumes after it', async () => {
    const answers = { isRefused: true };
    const { importer, cursors, seen } = buildImporter({
      readChesscomMonth: async (_playerName, month) => {
        seen.requests.push(month);
        const isRefused = answers.isRefused && month === '2026/10';
        return await Promise.resolve(
          isRefused
            ? { outcome: 'refused' as const, status: '429' }
            : {
                outcome: 'read' as const,
                value: { kind: 'listed' as const, candidates: buildCandidates(month) },
              },
        );
      },
    });
    await importer.start('chesscom');
    expect(seen.progress.at(-1)).toEqual({
      playerName: 'reader',
      status: 'refused',
      gameCount: 2,
      readSteps: 2,
      totalSteps: 3,
      canResume: true,
    });
    expect(seen.failures).toEqual(['chesscom 429']);
    expect(cursors['chesscom:reader']).toMatchObject({
      isComplete: false,
      readMonths: ['2026/11'],
      nextRefreshAt: IN_ONE_HOUR,
    });
    answers.isRefused = false;
    seen.requests.length = 0;
    await importer.start('chesscom');
    expect(seen.requests).toEqual(['months of reader', '2026/12', '2026/10']);
    expect(seen.progress.at(-1)?.status).toBe('imported');
  });

  it('says a player is unknown without reporting it', async () => {
    const { importer, cursors, seen } = buildImporter({
      readChesscomMonths: async () => await Promise.resolve({ outcome: 'unknown-player' as const }),
    });
    await importer.start('chesscom');
    expect(describeProgress(seen.progress)).toEqual([
      'reader running 0 games 0/null',
      'reader unknown-player 0 games 0/null',
    ]);
    expect(seen.failures).toEqual([]);
    expect(cursors['chesscom:reader']?.nextRefreshAt).toBe(IN_FIVE_MINUTES);
  });

  it('goes past a month the site lists and cannot serve, and asks for it again later', async () => {
    const { importer, cursors, seen } = buildImporter({
      readChesscomMonth: async (_playerName, month) =>
        await Promise.resolve({
          outcome: 'read' as const,
          value:
            month === '2026/11'
              ? { kind: 'missing' as const }
              : { kind: 'listed' as const, candidates: buildCandidates(month) },
        }),
    });
    await importer.start('chesscom');
    expect(seen.failures).toEqual(['chesscom 404']);
    expect(describeProgress(seen.progress).slice(1)).toEqual([
      'reader running 1 games 1/3',
      'reader running 1 games 2/3',
      'reader running 2 games 3/3',
      'reader imported 2 games 3/3',
    ]);
    expect(cursors['chesscom:reader']?.readMonths).toEqual(['2026/10']);
  });

  it('forgets no month whose games could not be kept', async () => {
    const answers = ['stored', 'in-memory-only', 'stored'] as const;
    const calls = { count: 0 };
    const { importer, cursors, seen } = buildImporter({
      storeGames: async () => {
        const answer = answers[calls.count] ?? 'stored';
        calls.count += 1;
        return await Promise.resolve(answer);
      },
      readChesscomMonths: async () =>
        await Promise.resolve({
          outcome: 'read' as const,
          value: ['2026/11', '2026/10', '2026/09'],
        }),
    });
    await importer.start('chesscom');
    expect(seen.progress.at(-1)?.status).toBe('imported');
    expect(cursors['chesscom:reader']).toMatchObject({
      isComplete: false,
      readMonths: ['2026/11'],
      nextRefreshAt: IN_FIVE_MINUTES,
    });
  });

  it('reports an unexpected error, and starts again afterwards', async () => {
    const broken = new Error('broken');
    const answers = { isBroken: true };
    const { importer, seen } = buildImporter({
      storeGames: async () => {
        if (answers.isBroken) throw broken;
        return await Promise.resolve('stored' as const);
      },
    });
    await importer.start('chesscom');
    expect(seen.errors).toEqual([broken]);
    expect(describeProgress(seen.progress).at(-1)).toBe('reader unreadable 0 games 0/null');
    answers.isBroken = false;
    await importer.start('chesscom');
    expect(seen.progress.at(-1)?.status).toBe('imported');
  });
});

describe('an import from Lichess', () => {
  it('reads page after page down to the first game, then only what is new', async () => {
    const pages = [[90, 80], [70, 60], [50], [95], []];
    const { importer, names, cursors, seen } = buildImporter({
      readLichessPage: async (_playerName, range) => {
        seen.requests.push(`${range.since} to ${range.until}`);
        const createdAts = pages.shift() ?? [];
        const candidates = createdAts.map(
          (createdAt) => () => buildPlayedGame({ id: String(createdAt) }),
        );
        return await Promise.resolve({
          outcome: 'read' as const,
          value: { candidates, createdAts },
        });
      },
    });
    names.lichess = 'reader';
    await importer.start('lichess');
    expect(seen.requests).toEqual(['null to null', 'null to 79', 'null to 59']);
    expect(seen.storedIds).toEqual(['90', '80', '70', '60', '50']);
    expect(describeProgress(seen.progress)).toEqual([
      'reader running 0 games 0/null',
      'reader running 2 games 1/null',
      'reader running 4 games 2/null',
      'reader running 5 games 3/null',
      'reader imported 5 games 3/null',
    ]);
    expect(cursors['lichess:reader']).toMatchObject({ isComplete: true, newestCreatedAt: 90 });
    expect(seen.failures).toEqual([]);
    await importer.start('lichess');
    await importer.start('lichess');
    expect(seen.requests.slice(3)).toEqual(['91 to null', '96 to null']);
  });

  it('hands back the failure of a page', async () => {
    const { importer, names, seen } = buildImporter({
      readLichessPage: async () => await Promise.resolve({ outcome: 'offline' as const }),
    });
    names.lichess = 'reader';
    await importer.start('lichess');
    expect(seen.progress.at(-1)?.status).toBe('offline');
    expect(seen.failures).toEqual([]);
  });
});

function buildStoppableImporter() {
  const months: { signal: AbortSignal; finish: () => void }[] = [];
  const built = buildImporter({
    readChesscomMonth: (playerName, month, signal) =>
      new Promise((resolve) => {
        built.seen.requests.push(`${month} of ${playerName}`);
        months.push({
          signal,
          finish: () => {
            resolve({
              outcome: 'read',
              value: { kind: 'listed', candidates: buildCandidates(month) },
            });
          },
        });
      }),
  });
  return { ...built, months };
}

describe('stopping an import', () => {
  it('drops the month being read, keeps the others and can resume', async () => {
    const { importer, cursors, seen, months } = buildStoppableImporter();
    const running = importer.start('chesscom');
    await settle();
    months[0]?.finish();
    await settle();
    months[1]?.finish();
    await settle();
    importer.stop('chesscom');
    expect(months[2]?.signal.aborted).toBe(true);
    months[2]?.finish();
    await running;
    expect(seen.storedIds).toEqual(['2026/12', '2026/11']);
    expect(seen.yieldCount).toBe(4);
    expect(seen.progress.at(-1)).toMatchObject({
      status: 'stopped',
      gameCount: 2,
      canResume: true,
    });
    expect(cursors['chesscom:reader']?.readMonths).toEqual(['2026/11']);
  });

  it('does nothing when nothing runs', () => {
    const { importer, seen } = buildImporter();
    importer.stop('chesscom');
    importer.stop('lichess');
    expect(seen.progress).toEqual([]);
  });
});

describe('the name an import reads', () => {
  it('starts nothing without a name, nor twice for the same one', async () => {
    const { importer, names, seen, months } = buildStoppableImporter();
    await importer.start('lichess');
    names.chesscom = '';
    await importer.start('chesscom');
    expect(seen.progress).toEqual([]);
    names.chesscom = 'reader';
    const running = importer.start('chesscom');
    await importer.start('chesscom');
    await settle();
    expect(seen.requests).toEqual(['months of reader', '2026/12 of reader']);
    importer.stop('chesscom');
    months[0]?.finish();
    await running;
  });

  it('knows a malformed name is unknown without asking the site', async () => {
    const { importer, names, seen } = buildImporter();
    names.chesscom = 'no such/player';
    await importer.start('chesscom');
    expect(seen.requests).toEqual([]);
    expect(describeProgress(seen.progress)).toEqual([
      'no such/player unknown-player 0 games 0/null',
    ]);
  });

  it('leaves the old name for the new one, whose progress alone shows', async () => {
    const { importer, names, seen, months } = buildStoppableImporter();
    const first = importer.start('chesscom');
    await settle();
    names.chesscom = 'other';
    const second = importer.start('chesscom');
    expect(months[0]?.signal.aborted).toBe(true);
    months[0]?.finish();
    await first;
    await settle();
    expect(describeProgress(seen.progress)).toEqual([
      'reader running 0 games 0/null',
      'other running 0 games 0/null',
    ]);
    names.chesscom = '?';
    await importer.start('chesscom');
    months[1]?.finish();
    await second;
    expect(describeProgress(seen.progress).slice(2)).toEqual(['? unknown-player 0 games 0/null']);
  });
});

describe('refresh', () => {
  it('reads the current month and the newest page, quietly, at most every five minutes', async () => {
    const { importer, names, cursors, seen } = buildImporter();
    names.lichess = 'reader';
    await Promise.all([importer.refresh(NOW), importer.refresh(NOW)]);
    expect(seen.requests.toSorted()).toEqual(['2026/12 of reader', 'null to null of reader']);
    expect(seen.storedIds).toEqual(['2026/12 a', '2026/12 b']);
    expect(seen.progress).toEqual([]);
    expect(cursors['chesscom:reader']?.isComplete).toBe(false);
    await importer.refresh(new Date(IN_FIVE_MINUTES - 1));
    expect(seen.requests).toHaveLength(2);
    await importer.refresh(new Date(IN_FIVE_MINUTES));
    expect(seen.requests).toHaveLength(4);
  });

  it('reads one Lichess page only, and leaves the rest to an import', async () => {
    const { importer, names, cursors, seen } = buildImporter({
      readLichessPage: async () => {
        seen.requests.push('page');
        return await Promise.resolve({
          outcome: 'read' as const,
          value: { candidates: [], createdAts: [9, 8] },
        });
      },
    });
    names.chesscom = '';
    names.lichess = 'reader';
    await importer.refresh(NOW);
    expect(seen.requests).toEqual(['page']);
    expect(cursors['lichess:reader']?.gaps).toEqual([{ since: null, until: 7 }]);
  });

  it('leaves what an earlier import had not read to the next import', async () => {
    const { importer, names, cursors, seen } = buildImporter({
      readLichessPage: async (_playerName, range) => {
        seen.requests.push(`${range.since} to ${range.until}`);
        return await Promise.resolve({
          outcome: 'read' as const,
          value: { candidates: [], createdAts: [] },
        });
      },
    });
    names.chesscom = '';
    names.lichess = 'reader';
    cursors['lichess:reader'] = {
      ...EMPTY_IMPORT_CURSOR,
      newestCreatedAt: 20,
      gaps: [{ since: null, until: 7 }],
    };
    await importer.refresh(NOW);
    expect(seen.requests).toEqual(['21 to null']);
    expect(cursors['lichess:reader'].gaps).toEqual([{ since: null, until: 7 }]);
  });

  it('waits an hour after a refusal', async () => {
    const { importer, cursors, seen } = buildImporter({
      readChesscomMonth: async () =>
        await Promise.resolve({ outcome: 'refused' as const, status: '403' }),
    });
    await importer.refresh(NOW);
    expect(seen.failures).toEqual(['chesscom 403']);
    expect(cursors['chesscom:reader']?.nextRefreshAt).toBe(IN_ONE_HOUR);
  });

  it('says nothing of a current month without a game yet', async () => {
    const { importer, seen } = buildImporter({
      readChesscomMonth: async () =>
        await Promise.resolve({ outcome: 'read' as const, value: { kind: 'missing' as const } }),
    });
    await importer.refresh(NOW);
    expect([seen.failures, seen.errors, seen.storedIds]).toEqual([[], [], []]);
  });

  it('skips a site without a usable name, or whose import runs', async () => {
    const { importer, names, seen, months } = buildStoppableImporter();
    names.lichess = 'x';
    const running = importer.start('chesscom');
    await importer.refresh(NOW);
    await settle();
    expect(seen.requests).toEqual(['months of reader', '2026/12 of reader']);
    importer.stop('chesscom');
    months[0]?.finish();
    await running;
  });

  it('reports an unexpected error and lets the next import run', async () => {
    const broken = new Error('broken');
    const loads = { count: 0 };
    const { importer, seen } = buildImporter({
      loadCursor: async () => {
        loads.count += 1;
        if (loads.count === 1) throw broken;
        return await Promise.resolve(EMPTY_IMPORT_CURSOR);
      },
    });
    await importer.refresh(NOW);
    expect(seen.errors).toEqual([broken]);
    await importer.start('chesscom');
    expect(seen.progress.at(-1)?.status).toBe('imported');
  });
});
