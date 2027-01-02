import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { listGamesOpenedBy, listPlayersOfGames, listRoundEntriesOfGames } from './games.repository';
import { buildMyGames, type MyGameView } from './my-games.core';

// @FollowsBlueprint service-read-model
export async function listMyGames(accountId: string): Promise<MyGameView[]> {
  const opened = await listGamesOpenedBy(accountId);
  const gameIds = opened.map((row) => row.game.id);
  addWideEventFields({ 'my_games.listed': gameIds.length });
  const [players, entries] = await Promise.all([
    listPlayersOfGames(gameIds),
    listRoundEntriesOfGames(gameIds),
  ]);
  return buildMyGames(
    opened.map(({ game, openedAt }) => ({
      joinCode: game.joinCode,
      phase: game.phase,
      currentRound: game.currentRound,
      openedAt,
      hasExpansion: game.hasExpansion,
      players: players.filter((player) => player.gameId === game.id),
      entries: entries.filter((entry) => entry.gameId === game.id),
    })),
    accountId,
  );
}
