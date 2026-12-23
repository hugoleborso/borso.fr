import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { assembleBidTable, selectGameWinners } from './game.core';
import { didCommitRound, type GameRow, listBidsForRound, listPlayers } from './games.repository';
import { resolveRound } from './round.core';

// @FollowsBlueprint service-orchestration
export async function resolveWhenEverybodyHasAnswered(game: GameRow, now: Date): Promise<void> {
  const players = await listPlayers(game.id);
  const bids = await listBidsForRound(game.id, game.currentRound);
  const amountByPlayerId = new Map(bids.map((bid) => [bid.playerId, bid.amount]));
  const table = assembleBidTable(players, amountByPlayerId);
  addWideEventFields({ 'round.number': game.currentRound, 'round.is_resolved': table !== null });
  if (table === null) return;

  const resolution = resolveRound({ bids: table, crateBefore: game.crateBananas });
  const standings = resolution.outcomes.map((outcome) => ({
    playerId: outcome.playerId,
    stash: outcome.stashAfter,
  }));
  const winnerIds = selectGameWinners(standings, game.winningScore);
  addWideEventFields({ 'round.game_winners': winnerIds.length });

  await didCommitRound({
    gameId: game.id,
    roundNumber: game.currentRound,
    resolution,
    winnerIds,
    now,
  });
}
