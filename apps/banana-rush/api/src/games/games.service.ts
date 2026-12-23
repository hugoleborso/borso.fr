import { randomUUID } from 'node:crypto';
import { refuseStart } from '@domain/game-lifecycle.core';
import { hasRoundTimerExpired } from '@domain/round-clock.core';
import {
  MAXIMUM_SEATS,
  STARTING_CRATE_BANANAS,
  STARTING_STASH_BANANAS,
} from '@domain/game-setup.core';
import { GameError } from '../helpers/errors/game-error.types';
import { retryOnConflictAbort } from '@borso/shared/persistence/database/conflict-abort';
import { broadcastGame } from '../realtime/realtime.service';
import { buildGameView } from './game-view.core';
import {
  AUTOMATIC_BID_BANANAS,
  listOpenSeats,
  narrowGameStatus,
  refuseJoin,
  refuseLostSeating,
  selectMissingBidders,
  selectWinnersWhenFinished,
} from './game.core';
import type { CreateGameInput, JoinGameInput } from './games.schema';
import {
  type BidToWrite,
  didClaimBid,
  findGameByJoinCode,
  findLatestRoundResult,
  findPlayerByTokenHash,
  type GameRow,
  insertBidsForMissingPlayers,
  listBidsForRound,
  listPlayers,
  listRoundResults,
  type PlayerRow,
  seatPlayer,
  startGameInLobby,
} from './games.repository';
import type { GameView, RoundResultView, SeatedPlayer } from './games.types';
import { insertGameUnlessCodeTaken } from './game-creation.repository';
import { buildJoinCode } from './join-code.utils';
import { hashPlayerToken } from './player-token.utils';
import { resolveWhenEverybodyHasAnswered } from './round-resolution.service';
import { addWideEventFields, countInWideEvent } from '../helpers/observability/wide-event.adapter';

export const FIRST_ROUND = 1;
const FIRST_SEAT = 0;
const JOIN_CODE_ATTEMPTS = 8;
const CONFLICT_RETRIES = MAXIMUM_SEATS - 1;

export async function loadGameOrRefuse(joinCode: string): Promise<GameRow> {
  const game = await findGameByJoinCode(joinCode);
  if (game === null) throw new GameError('game-not-found');
  addWideEventFields({ 'game.id': game.id, 'game.round': game.currentRound });
  return game;
}

export async function loadPlayerOrRefuse(gameId: string, token: string): Promise<PlayerRow> {
  const player = await findPlayerByTokenHash(gameId, hashPlayerToken(token));
  if (player === null) throw new GameError('not-a-player');
  addWideEventFields({ 'game.seat_order': player.seatOrder, 'game.is_host': player.isHost });
  return player;
}

export async function describeGame(game: GameRow, viewerId: string | null): Promise<GameView> {
  const [players, bidsThisRound, lastRound] = await Promise.all([
    listPlayers(game.id),
    listBidsForRound(game.id, game.currentRound),
    findLatestRoundResult(game.id),
  ]);
  const status = narrowGameStatus(game.status);
  addWideEventFields({
    'game.id': game.id,
    'game.status': status,
    'game.round': game.currentRound,
    'game.crate_bananas': game.crateBananas,
    'game.players': players.length,
    'game.max_players': game.maxPlayers,
    'game.bids_placed': bidsThisRound.length,
  });
  const standings = players.map((player) => ({
    playerId: player.id,
    stash: player.stashBananas,
  }));
  const winnerIds = selectWinnersWhenFinished(status, standings, game.winningScore);

  return buildGameView({
    game: {
      joinCode: game.joinCode,
      status,
      maxPlayers: game.maxPlayers,
      winningScore: game.winningScore,
      roundTimerSeconds: game.roundTimerSeconds,
      crateBananas: game.crateBananas,
      currentRound: game.currentRound,
      roundOpenedAt: game.roundOpenedAt,
      rematchJoinCode: game.rematchJoinCode,
    },
    players,
    bidsThisRound,
    lastRound,
    winnerIds,
    viewerId,
  });
}

export async function publishGame(game: GameRow): Promise<void> {
  await broadcastGame(game.id, await describeGame(game, null));
}

export async function claimFreeJoinCode<Claimed>(
  claim: (joinCode: string) => Promise<Claimed | null>,
): Promise<Claimed> {
  for (let attempt = 0; attempt < JOIN_CODE_ATTEMPTS; attempt += 1) {
    const joinCode = buildJoinCode(() => Math.random());
    const claimed = await retryOnConflictAbort(async () => await claim(joinCode), CONFLICT_RETRIES);
    if (claimed !== null) return claimed;
  }
  throw new Error('could not find a free join code');
}

// @FollowsBlueprint service-orchestration
export async function createGame(input: CreateGameInput, now: Date): Promise<SeatedPlayer> {
  const game = await claimFreeJoinCode(
    async (joinCode) =>
      await insertGameUnlessCodeTaken(joinCode, {
        status: 'lobby',
        maxPlayers: input.maxPlayers,
        roundTimerSeconds: input.roundTimerSeconds,
        winningScore: input.winningScore,
        crateBananas: STARTING_CRATE_BANANAS,
        currentRound: FIRST_ROUND,
        roundOpenedAt: null,
        createdAt: now,
        finishedAt: null,
        rematchJoinCode: null,
      }),
  );

  const playerToken = randomUUID();
  const seating = await seatPlayer(
    {
      gameId: game.id,
      tokenHash: hashPlayerToken(playerToken),
      nickname: input.nickname,
      avatar: input.avatar,
      stashBananas: STARTING_STASH_BANANAS,
      isHost: true,
      joinedAt: now,
    },
    [FIRST_SEAT],
  );
  if (seating.kind === 'lost') throw new Error(`a new game refused its host: ${seating.loss}`);
  const player = seating.player;

  return { game: await describeGame(game, player.id), playerId: player.id, playerToken };
}

async function seatJoiningPlayer(
  joinCode: string,
  input: JoinGameInput,
  now: Date,
): Promise<{ readonly game: GameRow; readonly player: PlayerRow; readonly playerToken: string }> {
  const game = await loadGameOrRefuse(joinCode);
  const players = await listPlayers(game.id);
  const refusal = refuseJoin(
    narrowGameStatus(game.status),
    players.length,
    game.maxPlayers,
    players.map((player) => player.avatar),
    input.avatar,
  );
  if (refusal !== null) throw new GameError(refusal);

  const playerToken = randomUUID();
  countInWideEvent('game.seating_attempts', 1);
  const seating = await seatPlayer(
    {
      gameId: game.id,
      tokenHash: hashPlayerToken(playerToken),
      nickname: input.nickname,
      avatar: input.avatar,
      stashBananas: STARTING_STASH_BANANAS,
      isHost: false,
      joinedAt: now,
    },
    listOpenSeats(
      players.map((seated) => seated.seatOrder),
      game.maxPlayers,
    ),
  );
  if (seating.kind === 'lost') throw new GameError(refuseLostSeating(seating.loss));
  addWideEventFields({ 'game.seat_order': seating.player.seatOrder });
  return { game, player: seating.player, playerToken };
}

export async function joinGame(
  joinCode: string,
  input: JoinGameInput,
  now: Date,
): Promise<SeatedPlayer> {
  const { game, player, playerToken } = await retryOnConflictAbort(
    async () => await seatJoiningPlayer(joinCode, input, now),
    CONFLICT_RETRIES,
  );
  await publishGame(game);
  return { game: await describeGame(game, player.id), playerId: player.id, playerToken };
}

async function startGameOnce(
  joinCode: string,
  token: string,
  now: Date,
): Promise<{ readonly started: GameRow; readonly playerId: string }> {
  const game = await loadGameOrRefuse(joinCode);
  const player = await loadPlayerOrRefuse(game.id, token);
  if (!player.isHost) throw new GameError('not-host');

  const players = await listPlayers(game.id);
  const refusal = refuseStart(narrowGameStatus(game.status), players.length);
  if (refusal !== null) throw new GameError(refusal);

  const started = await startGameInLobby(game.id, now);
  if (started === null) throw new GameError('not-in-lobby');
  return { started, playerId: player.id };
}

export async function startGame(joinCode: string, token: string, now: Date): Promise<GameView> {
  const { started, playerId } = await retryOnConflictAbort(
    async () => await startGameOnce(joinCode, token, now),
    CONFLICT_RETRIES,
  );
  await publishGame(started);
  return await describeGame(started, playerId);
}

export async function readGame(joinCode: string, token: string | null): Promise<GameView> {
  const game = await loadGameOrRefuse(joinCode);
  if (token === null) return await describeGame(game, null);
  const player = await findPlayerByTokenHash(game.id, hashPlayerToken(token));
  return await describeGame(game, player?.id ?? null);
}

export async function findSocketSubject(
  joinCode: string,
  token: string | null,
): Promise<{ readonly gameId: string; readonly playerId: string | null } | null> {
  const game = await findGameByJoinCode(joinCode);
  if (game === null) return null;
  if (token === null) return { gameId: game.id, playerId: null };
  const player = await findPlayerByTokenHash(game.id, hashPlayerToken(token));
  return { gameId: game.id, playerId: player?.id ?? null };
}

export async function placeBid(
  joinCode: string,
  token: string,
  amount: number,
  now: Date,
): Promise<GameView> {
  const game = await loadGameOrRefuse(joinCode);
  if (narrowGameStatus(game.status) !== 'playing') throw new GameError('not-playing');
  const player = await loadPlayerOrRefuse(game.id, token);

  addWideEventFields({ 'bid.amount': amount, 'bid.round': game.currentRound });
  const wasAccepted = await didClaimBid({
    gameId: game.id,
    playerId: player.id,
    roundNumber: game.currentRound,
    amount,
    placedAt: now,
  });
  if (!wasAccepted) throw new GameError('already-bid');

  await resolveWhenEverybodyHasAnswered(game, now);

  const refreshed = await loadGameOrRefuse(joinCode);
  await publishGame(refreshed);
  return await describeGame(refreshed, player.id);
}

export async function resolveExpiredRound(
  joinCode: string,
  token: string | null,
  now: Date,
): Promise<GameView> {
  const game = await loadGameOrRefuse(joinCode);
  if (narrowGameStatus(game.status) !== 'playing') throw new GameError('not-playing');
  if (!hasRoundTimerExpired(game.roundOpenedAt, game.roundTimerSeconds, now)) {
    throw new GameError('round-still-open');
  }

  const players = await listPlayers(game.id);
  const bids = await listBidsForRound(game.id, game.currentRound);
  const amountByPlayerId = new Map(bids.map((bid) => [bid.playerId, bid.amount]));
  const automatic: readonly BidToWrite[] = selectMissingBidders(players, amountByPlayerId).map(
    (player) => ({
      gameId: game.id,
      playerId: player.id,
      roundNumber: game.currentRound,
      amount: AUTOMATIC_BID_BANANAS,
      placedAt: now,
    }),
  );
  addWideEventFields({ 'round.automatic_bids': automatic.length });
  await insertBidsForMissingPlayers(automatic);
  await resolveWhenEverybodyHasAnswered(game, now);

  const refreshed = await loadGameOrRefuse(joinCode);
  await publishGame(refreshed);
  const viewer =
    token === null ? null : await findPlayerByTokenHash(refreshed.id, hashPlayerToken(token));
  return await describeGame(refreshed, viewer?.id ?? null);
}

export async function readGameRounds(joinCode: string): Promise<readonly RoundResultView[]> {
  const game = await loadGameOrRefuse(joinCode);
  const rounds = await listRoundResults(game.id);
  addWideEventFields({ 'game.rounds_resolved': rounds.length });
  return rounds;
}
