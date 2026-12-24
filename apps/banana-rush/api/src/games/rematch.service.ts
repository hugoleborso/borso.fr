import { randomUUID } from 'node:crypto';
import { STARTING_CRATE_BANANAS } from '@domain/game-setup.core';
import { GameError } from '../helpers/errors/game-error.types';
import { narrowGameStatus } from './game.core';
import {
  claimFreeJoinCode,
  describeGame,
  FIRST_ROUND,
  loadGameOrRefuse,
  loadPlayerOrRefuse,
  publishGame,
} from './games.service';
import { findGameById, type GameRow, listPlayers, updatePlayerToken } from './games.repository';
import { type RematchOutcome, startRematchUnlessAnnounced } from './game-creation.repository';
import type { GameView, SeatedPlayer } from './games.types';
import { hashPlayerToken } from './player-token.utils';
import { buildRematchSeats, refuseRematch, selectSeatForAvatar } from './rematch.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

async function seatRematch(game: GameRow, now: Date): Promise<void> {
  const players = await listPlayers(game.id);
  const seats = buildRematchSeats(players).map((seat) => ({
    tokenHash: hashPlayerToken(randomUUID()),
    nickname: seat.nickname,
    avatar: seat.avatar,
    stashBananas: seat.stashBananas,
    seatOrder: seat.seatOrder,
    isHost: seat.isHost,
    joinedAt: now,
  }));
  await claimFreeJoinCode(async (joinCode): Promise<RematchOutcome | null> => {
    if (joinCode === game.joinCode) return null;
    const outcome = await startRematchUnlessAnnounced({
      finishedGameId: game.id,
      joinCode,
      game: {
        status: 'lobby',
        maxPlayers: game.maxPlayers,
        roundTimerSeconds: game.roundTimerSeconds,
        winningScore: game.winningScore,
        crateBananas: STARTING_CRATE_BANANAS,
        currentRound: FIRST_ROUND,
        roundOpenedAt: null,
        createdAt: now,
        finishedAt: null,
        rematchJoinCode: null,
      },
      players: seats,
    });
    return outcome === 'code-taken' ? null : outcome;
  });
}

// @FollowsBlueprint service-orchestration
export async function startRematch(joinCode: string, token: string, now: Date): Promise<GameView> {
  const game = await loadGameOrRefuse(joinCode);
  const player = await loadPlayerOrRefuse(game.id, token);
  const refusal = refuseRematch(narrowGameStatus(game.status), player.isHost);
  if (refusal !== null) throw new GameError(refusal);
  addWideEventFields({ 'rematch.is_new': game.rematchJoinCode === null });
  if (game.rematchJoinCode !== null) return await describeGame(game, player.id);

  await seatRematch(game, now);

  const announced = await findGameById(game.id);
  if (announced === null) throw new GameError('game-not-found');
  await publishGame(announced);
  return await describeGame(announced, player.id);
}

export async function claimRematchSeat(joinCode: string, token: string): Promise<SeatedPlayer> {
  const game = await loadGameOrRefuse(joinCode);
  if (game.rematchJoinCode === null) throw new GameError('no-rematch');
  const player = await loadPlayerOrRefuse(game.id, token);

  const rematch = await loadGameOrRefuse(game.rematchJoinCode);
  addWideEventFields({ 'rematch.of_game_id': game.id });
  const seats = await listPlayers(rematch.id);
  const seatId = selectSeatForAvatar(seats, player.avatar);
  if (seatId === null) throw new GameError('not-a-player');

  const playerToken = randomUUID();
  const claimed = await updatePlayerToken(seatId, hashPlayerToken(playerToken));
  if (claimed === null) throw new GameError('not-a-player');

  return { game: await describeGame(rematch, claimed.id), playerId: claimed.id, playerToken };
}
