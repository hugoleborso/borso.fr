import { GameError } from '../helpers/errors/game-error.types';
import { getGameOrRefuse, loadGame, readSeats, runGameTransaction } from '../games/games.service';
import { chooseGroupOffer } from '../groups/group-offer.core';
import { isReaderInGroup } from '../groups/groups.service';
import { computeGameStatistics } from './game-statistics.core';
import { cutHistoryPage, readHistoryCursor } from './history-cursor.core';
import { buildHistoryEntries, describeTable } from './history-entry.core';
import { listPlayedGames, listPlayedSeats, listTableSeats } from './history.repository';
import type { HistoryCursor, HistoryPage, StatisticsAnswer } from './history.types';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';

export const HISTORY_PAGE_SIZE = 20;
const EMPTY_HISTORY: HistoryPage = { games: [], next: null };

function readCursorOrRefuse(text: string | undefined): HistoryCursor | null {
  if (text === undefined) return null;
  const cursor = readHistoryCursor(text);
  if (cursor === null) throw new GameError('value-out-of-range');
  return cursor;
}

// @FollowsBlueprint service-read-model
export async function readHistory(
  playerId: string | null,
  cursorText: string | undefined,
): Promise<HistoryPage> {
  const cursor = readCursorOrRefuse(cursorText);
  if (playerId === null) return EMPTY_HISTORY;
  const seats = await listPlayedSeats(playerId, cursor, HISTORY_PAGE_SIZE + 1);
  const { page, next } = cutHistoryPage(seats, HISTORY_PAGE_SIZE);
  addWideEventFields({
    'history.has_cursor': cursor !== null,
    'history.games': page.length,
    'history.has_next': next !== null,
  });
  const codes = page.map((seat) => seat.gameCode);
  const [games, tableSeats] = await Promise.all([listPlayedGames(codes), listTableSeats(codes)]);
  return { games: buildHistoryEntries(page, games, tableSeats), next };
}

export async function readStatistics(
  code: string,
  viewerId: string | null,
): Promise<StatisticsAnswer> {
  const read = await runGameTransaction(async (executor) => {
    const game = await getGameOrRefuse(executor, code);
    return { loaded: await loadGame(executor, game), seats: await readSeats(executor, game.code) };
  });
  const { game, records } = read.loaded;
  if (game.status !== 'finished') throw new GameError('not-finished');
  const statistics = computeGameStatistics(game.settings, records);
  const score = { winner: statistics.winner, points: statistics.finalPoints };
  const humanIds = read.seats.flatMap((seat) => (seat.playerId === null ? [] : [seat.playerId]));
  const isMember = await isReaderInGroup(game.groupId, viewerId);
  return {
    code: game.code,
    mode: game.settings.mode,
    expansions: game.settings.expansions,
    startedAt: records[0]?.at ?? '',
    finishedAt: records.at(-1)?.at ?? '',
    groupId: game.groupId,
    groupOffer: chooseGroupOffer({ groupId: game.groupId, humanIds }, viewerId, isMember),
    seats: describeTable(
      read.seats.map((seat) => ({ ...seat, gameCode: game.code })),
      game.code,
      score,
    ),
    statistics,
  };
}
