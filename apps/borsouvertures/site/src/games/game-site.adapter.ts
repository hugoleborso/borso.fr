import { z } from 'zod';
import { parseStoredRecord } from '@borso/shared/persistence/browser/stored-value';
import { parseChesscomMonthGames, parseChesscomMonths } from './chesscom.core';
import type { ChesscomMonth, CreationRange, LichessPage, SiteRead } from './game-site.types';
import {
  nameRejectedAnswer,
  nameUnansweredRequest,
  type RejectedAnswer,
} from './game-site-failure.core';
import { parseLichessPage } from './lichess.core';
import type { GameSite } from './played-game.types';

const CHESSCOM_API = 'https://api.chess.com/pub/player';
const LICHESS_API = 'https://lichess.org/api/games/user';
const LICHESS_ACCEPT = 'application/x-ndjson';
const CHESSCOM_ACCEPT = 'application/json';

const bodySchema = z.unknown();

export const LICHESS_PAGE_SIZE = 100;

export class GameImportFailedError extends Error {
  readonly tags: { site: GameSite; status: string };

  constructor(site: GameSite, status: string) {
    super(`The import of games from ${site} failed with ${status}.`);
    this.name = 'GameImportFailedError';
    this.tags = { site, status };
  }
}

export interface GameSiteConnection {
  fetch: (url: string, options: RequestInit) => Promise<Response>;
  readIsOnline: () => boolean;
}

interface SiteRequest {
  url: string;
  accept: string;
  cache: RequestCache;
  signal: AbortSignal;
}

type SiteAnswer = { outcome: 'read'; value: string } | RejectedAnswer;

async function readAnswer(response: Response): Promise<SiteAnswer> {
  if (response.ok) return { outcome: 'read', value: await response.text() };
  return nameRejectedAnswer(response.status);
}

async function requestSite(
  connection: GameSiteConnection,
  { url, accept, cache, signal }: SiteRequest,
): Promise<SiteAnswer> {
  try {
    return await readAnswer(
      await connection.fetch(url, { headers: { Accept: accept }, cache, signal }),
    );
  } catch {
    return nameUnansweredRequest(signal.aborted, connection.readIsOnline());
  }
}

function nameParsedValue<Value>(value: Value | null): SiteRead<Value> {
  return value === null ? { outcome: 'unreadable', status: '200' } : { outcome: 'read', value };
}

function buildChesscomRequest(path: string, cache: RequestCache, signal: AbortSignal): SiteRequest {
  return { url: `${CHESSCOM_API}/${path}`, accept: CHESSCOM_ACCEPT, cache, signal };
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export async function readChesscomMonths(
  connection: GameSiteConnection,
  playerName: string,
  signal: AbortSignal,
): Promise<SiteRead<string[]>> {
  const answer = await requestSite(
    connection,
    buildChesscomRequest(`${playerName}/games/archives`, 'no-cache', signal),
  );
  if (answer.outcome === 'absent') return { outcome: 'unknown-player' };
  if (answer.outcome !== 'read') return answer;
  return nameParsedValue(parseChesscomMonths(parseStoredRecord(answer.value, bodySchema)));
}

export async function readChesscomMonth(
  connection: GameSiteConnection,
  playerName: string,
  month: string,
  signal: AbortSignal,
): Promise<SiteRead<ChesscomMonth>> {
  const answer = await requestSite(
    connection,
    buildChesscomRequest(`${playerName}/games/${month}`, 'no-cache', signal),
  );
  if (answer.outcome === 'absent') return { outcome: 'read', value: { kind: 'missing' } };
  if (answer.outcome !== 'read') return answer;
  const monthRead = nameParsedValue(
    parseChesscomMonthGames(parseStoredRecord(answer.value, bodySchema), playerName),
  );
  if (monthRead.outcome !== 'read') return monthRead;
  return { outcome: 'read', value: { kind: 'listed', candidates: monthRead.value } };
}

function buildLichessUrl(playerName: string, range: CreationRange): string {
  const query = new URLSearchParams({ clocks: 'true', max: String(LICHESS_PAGE_SIZE) });
  if (range.since !== null) query.set('since', String(range.since));
  if (range.until !== null) query.set('until', String(range.until));
  return `${LICHESS_API}/${playerName}?${query.toString()}`;
}

export async function readLichessPage(
  connection: GameSiteConnection,
  playerName: string,
  range: CreationRange,
  signal: AbortSignal,
): Promise<SiteRead<LichessPage>> {
  const answer = await requestSite(connection, {
    url: buildLichessUrl(playerName, range),
    accept: LICHESS_ACCEPT,
    cache: 'no-store',
    signal,
  });
  if (answer.outcome === 'absent') return { outcome: 'unknown-player' };
  if (answer.outcome !== 'read') return answer;
  return nameParsedValue(parseLichessPage(answer.value, playerName));
}
