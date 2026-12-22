import { z } from 'zod';
import { parseStoredMap } from '@borso/shared/persistence/browser/stored-value';
import type { GameImportProgress, GameImportStatus } from './game-import.types';
import type { CreationRange } from './game-site.types';
import type { GameSite } from './played-game.types';

const MINUTE_MILLISECONDS = 60_000;
const DAYS_BEFORE_A_MONTH_IS_FINISHED = 2;
const MONTH_DIGITS = 2;
const MONTH_FIELD_SEPARATOR = '/';

export const REFRESH_GAP_MINUTES = 5;
export const REFRESH_GAP_AFTER_A_FAILURE_MINUTES = 60;

const rangeSchema = z.object({ since: z.number().nullable(), until: z.number().nullable() });

const importCursorSchema = z.object({
  isComplete: z.boolean(),
  readMonths: z.array(z.string()),
  newestCreatedAt: z.number().nullable(),
  gaps: z.array(rangeSchema),
  nextRefreshAt: z.number(),
});

export type ImportCursor = z.infer<typeof importCursorSchema>;

export const EMPTY_IMPORT_CURSOR: ImportCursor = {
  isComplete: false,
  readMonths: [],
  newestCreatedAt: null,
  gaps: [],
  nextRefreshAt: 0,
};

// @FollowsBlueprint core-persisted-slice-parsed-not-trusted
export function parseImportCursors(rawValue: string | null): Record<string, ImportCursor> {
  return parseStoredMap(rawValue, importCursorSchema);
}

export function buildImportCursorKey(site: GameSite, playerName: string): string {
  return `${site}:${playerName.toLowerCase()}`;
}

export function selectUsableCursor(
  cursor: ImportCursor | undefined,
  hasStoredGames: boolean,
): ImportCursor {
  const known = cursor ?? EMPTY_IMPORT_CURSOR;
  return hasStoredGames ? known : { ...EMPTY_IMPORT_CURSOR, nextRefreshAt: known.nextRefreshAt };
}

export function canResumeImport(cursor: ImportCursor): boolean {
  return !cursor.isComplete;
}

export function completeImport(cursor: ImportCursor): ImportCursor {
  return { ...cursor, isComplete: true };
}

export function isRefreshDue(cursor: ImportCursor, now: Date): boolean {
  return now.getTime() >= cursor.nextRefreshAt;
}

export function scheduleNextRefresh(
  cursor: ImportCursor,
  now: Date,
  gapMinutes: number,
): ImportCursor {
  return { ...cursor, nextRefreshAt: now.getTime() + gapMinutes * MINUTE_MILLISECONDS };
}

function formatMonth(instant: Date): string {
  const month = String(instant.getUTCMonth() + 1).padStart(MONTH_DIGITS, '0');
  return `${instant.getUTCFullYear()}${MONTH_FIELD_SEPARATOR}${month}`;
}

function isMonthFinished(month: string, now: Date): boolean {
  const [year, monthNumber] = month.split(MONTH_FIELD_SEPARATOR).map(Number);
  const finishedAt = Date.UTC(
    Number(year),
    Number(monthNumber),
    1 + DAYS_BEFORE_A_MONTH_IS_FINISHED,
  );
  return now.getTime() >= finishedAt;
}

export function listRecentMonths(now: Date): string[] {
  const current = formatMonth(now);
  const previous = formatMonth(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)));
  return isMonthFinished(previous, now) ? [current] : [current, previous];
}

export function listMonthsToRead(months: readonly string[], cursor: ImportCursor): string[] {
  return months.filter((month) => !cursor.readMonths.includes(month));
}

export function recordMonthRead(cursor: ImportCursor, month: string, now: Date): ImportCursor {
  if (!isMonthFinished(month, now)) return cursor;
  return { ...cursor, readMonths: [...new Set([...cursor.readMonths, month])] };
}

export function openNewestGap(cursor: ImportCursor): ImportCursor {
  const since = cursor.newestCreatedAt === null ? null : cursor.newestCreatedAt + 1;
  const olderGaps = cursor.gaps.filter((gap) => gap.until !== null);
  return { ...cursor, gaps: [{ since, until: null }, ...olderGaps] };
}

function listGapsLeft(gap: CreationRange, createdAts: number[], pageSize: number): CreationRange[] {
  if (createdAts.length < pageSize) return [];
  return [{ since: gap.since, until: Math.min(...createdAts) - 1 }];
}

export function recordPageRead(
  cursor: ImportCursor,
  createdAts: number[],
  pageSize: number,
): ImportCursor {
  const gaps = [
    ...cursor.gaps.slice(0, 1).flatMap((gap) => listGapsLeft(gap, createdAts, pageSize)),
    ...cursor.gaps.slice(1),
  ];
  const known = cursor.newestCreatedAt === null ? [] : [cursor.newestCreatedAt];
  const instants = [...known, ...createdAts];
  return {
    ...cursor,
    gaps,
    isComplete: gaps.length === 0,
    newestCreatedAt: instants.length === 0 ? null : Math.max(...instants),
  };
}

export function buildImportProgress(
  playerName: string,
  status: GameImportStatus,
): GameImportProgress {
  return { playerName, status, gameCount: 0, readSteps: 0, totalSteps: null, canResume: false };
}

export function selectShownImport(
  progress: GameImportProgress | null,
  playerName: string,
  cursor: ImportCursor | undefined,
): GameImportProgress {
  if (progress?.playerName === playerName) return progress;
  const canResume = canResumeImport(cursor ?? EMPTY_IMPORT_CURSOR);
  return { ...buildImportProgress(playerName, 'idle'), canResume };
}
