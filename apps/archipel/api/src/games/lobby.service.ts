import { randomUUID } from 'node:crypto';
import type { GameSettings, PlayerColour, SeatIndex } from '@domain/game-settings.types';
import { createInitialState } from '@domain/rules/initial-state.core';
import { chooseSeatColour } from '@domain/seat-colour.core';
import type { DatabaseExecutor } from '../database/client';
import { GameError } from '../helpers/errors/game-error.types';
import { broadcastRematch } from '../realtime/realtime.service';
import {
  findOpenSeat,
  type GameAnswer,
  listHumanSeats,
  refuseBotSeats,
  refuseColour,
  refuseSeatCount,
  type SeatedAnswer,
  type StoredGame,
} from './game-answer.core';
import type {
  BotSeatInput,
  ChangeLobbyInput,
  CreateGameInput,
  JoinGameInput,
} from './games.schema';
import {
  closeLobby,
  didClaimSeat,
  didHoldLobby,
  holdLobbyHost,
  insertGameUnlessCodeTaken,
  joinGroupOfGame,
  listSeats,
  releaseSeat,
  removeBotSeats,
  runInOneTransaction,
  type SeatRow,
  updateLobbySettings,
  updateSeatColour,
  updateHostSeat,
  updateSeatReady,
} from './games.repository';
import { decideLobbyLeave } from './lobby-leave.core';
import {
  retryGameWrite,
  describeGame,
  findTokenSeat,
  getGameOrRefuse,
  loadGame,
  publishLobby,
  selectViewer,
} from './games.service';
import { buildJoinCode } from './join-code.utils';
import { hashPlayerToken } from './player-token.utils';
import { describeGameEvent } from '../play/game-event.core';
import { drawFractionAtRandom } from '../play/random-outcome.adapter';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';

const JOIN_CODE_ATTEMPTS = 8;
const HOST_SEAT = 0;
const HOST_COLOUR = 'red';

export interface SeatPlayer {
  readonly playerId: string | null;
  readonly colour: PlayerColour | null;
}
const BOT_NICKNAME = '';

// @FollowsBlueprint service-orchestration
async function seatBots(
  executor: DatabaseExecutor,
  code: string,
  bots: readonly BotSeatInput[],
  now: Date,
): Promise<void> {
  for (const bot of bots) {
    const seats = await listSeats(executor, code);
    const colour = chooseSeatColour(
      seats.map((stored) => stored.colour),
      bot.seat,
    );
    if (colour === null) throw new GameError('seat-not-open');
    await didClaimSeat(executor, {
      gameCode: code,
      seatIndex: bot.seat,
      kind: 'bot',
      nickname: BOT_NICKNAME,
      colour,
      botLevel: bot.level,
      botStyle: bot.style,
      claimedAt: now,
    });
  }
}

export async function insertGameWithFreeCode(
  executor: DatabaseExecutor,
  settings: GameSettings,
  now: Date,
  hostSeat: SeatIndex = HOST_SEAT,
  groupId: string | null = null,
): Promise<StoredGame> {
  const snapshot = JSON.stringify(createInitialState(settings));
  for (let attempt = 0; attempt < JOIN_CODE_ATTEMPTS; attempt += 1) {
    const game = await insertGameUnlessCodeTaken(executor, {
      code: buildJoinCode(drawFractionAtRandom),
      settings,
      snapshot,
      hostSeat,
      createdAt: now,
      groupId,
    });
    if (game !== null) return game;
  }
  throw new Error('could not find a free invite code');
}

export async function createGame(
  input: CreateGameInput,
  now: Date,
  player: SeatPlayer,
  groupId: string | null = null,
): Promise<SeatedAnswer> {
  const refusal = refuseBotSeats(input.bots, [HOST_SEAT], input.settings.seatCount);
  if (refusal !== null) throw new GameError(refusal);
  const settings: GameSettings = { ...input.settings, mapSeed: randomUUID() };
  const seatToken = randomUUID();
  const game = await retryGameWrite(
    async () =>
      await runInOneTransaction(async (executor) => {
        const created = await insertGameWithFreeCode(executor, settings, now, HOST_SEAT, groupId);
        await didClaimSeat(executor, {
          gameCode: created.code,
          seatIndex: HOST_SEAT,
          kind: 'human',
          playerId: player.playerId,
          tokenHash: hashPlayerToken(seatToken),
          nickname: input.nickname,
          colour: player.colour ?? HOST_COLOUR,
          claimedAt: now,
        });
        await seatBots(executor, created.code, input.bots, now);
        return created;
      }),
  );
  recordProductEvent(describeGameEvent('game_created', game.settings));
  const loaded = await runInOneTransaction(async (executor) => await loadGame(executor, game));
  return { ...(await describeGame(loaded, { kind: 'seat', seat: HOST_SEAT })), seatToken };
}

async function claimJoiningSeat(
  executor: DatabaseExecutor,
  game: StoredGame,
  nickname: string,
  tokenHash: string,
  now: Date,
  player: SeatPlayer,
): Promise<SeatIndex | null> {
  if (!(await didHoldLobby(executor, game.code))) return null;
  const seats = await listSeats(executor, game.code);
  const seat = findOpenSeat(seats, game.settings.seatCount);
  if (seat === null) return null;
  const colour = chooseSeatColour(
    seats.map((stored) => stored.colour),
    seat,
    player.colour,
  );
  if (colour === null) return null;
  const isClaimed = await didClaimSeat(executor, {
    gameCode: game.code,
    seatIndex: seat,
    kind: 'human',
    playerId: player.playerId,
    tokenHash,
    nickname,
    colour,
    claimedAt: now,
  });
  if (!isClaimed) return null;
  if (player.playerId !== null) await joinGroupOfGame(executor, game.code, player.playerId, now);
  return seat;
}

export async function joinGame(
  code: string,
  input: JoinGameInput,
  now: Date,
  player: SeatPlayer,
): Promise<SeatedAnswer> {
  const seatToken = randomUUID();
  const joined = await retryGameWrite(
    async () =>
      await runInOneTransaction(async (executor) => {
        const game = await getGameOrRefuse(executor, code);
        const seat = await claimJoiningSeat(
          executor,
          game,
          input.nickname,
          hashPlayerToken(seatToken),
          now,
          player,
        );
        return { seat, loaded: await loadGame(executor, game) };
      }),
  );
  if (joined.seat === null) {
    return { ...(await describeGame(joined.loaded, { kind: 'spectator' })), seatToken: null };
  }
  recordProductEvent(describeGameEvent('seat_claimed', joined.loaded.game.settings));
  await publishLobby(joined.loaded);
  return {
    ...(await describeGame(joined.loaded, { kind: 'seat', seat: joined.seat })),
    seatToken,
  };
}

async function applyLobbyChange(
  executor: DatabaseExecutor,
  game: StoredGame,
  seat: SeatRow,
  input: ChangeLobbyInput,
  now: Date,
): Promise<StoredGame> {
  if (!(await didHoldLobby(executor, game.code))) throw new GameError('not-in-lobby');
  const isHostChange = input.settings !== undefined || input.bots !== undefined;
  if (isHostChange && seat.seatIndex !== game.hostSeat) throw new GameError('not-host');
  const seats = await listSeats(executor, game.code);
  const settings: GameSettings =
    input.settings === undefined
      ? game.settings
      : { ...input.settings, mapSeed: game.settings.mapSeed };
  const refusal =
    refuseSeatCount(seats, settings.seatCount, input.bots !== undefined) ??
    refuseBotSeats(input.bots ?? [], listHumanSeats(seats), settings.seatCount) ??
    (input.colour === undefined ? null : refuseColour(seats, seat.seatIndex, input.colour));
  if (refusal !== null) throw new GameError(refusal);
  if (input.colour !== undefined) {
    await updateSeatColour(executor, game.code, seat.seatIndex, input.colour);
  }
  if (input.ready !== undefined) {
    await updateSeatReady(executor, game.code, seat.seatIndex, input.ready ? now : null);
  }
  if (input.bots !== undefined) {
    await removeBotSeats(executor, game.code);
    await seatBots(executor, game.code, input.bots, now);
  }
  const snapshot = JSON.stringify(createInitialState(settings));
  await updateLobbySettings(executor, game.code, settings, snapshot);
  return { ...game, settings, snapshot };
}

export async function changeLobby(
  code: string,
  token: string,
  input: ChangeLobbyInput,
  now: Date,
): Promise<GameAnswer> {
  const changed = await retryGameWrite(
    async () =>
      await runInOneTransaction(async (executor) => {
        const game = await getGameOrRefuse(executor, code);
        const seat = await findTokenSeat(executor, game.code, token);
        if (seat === null) throw new GameError('not-a-player');
        const updated = await applyLobbyChange(executor, game, seat, input, now);
        return { seat, loaded: await loadGame(executor, updated) };
      }),
  );
  await publishLobby(changed.loaded);
  return await describeGame(changed.loaded, selectViewer(changed.seat));
}

async function applyLobbyLeave(
  executor: DatabaseExecutor,
  code: string,
  seat: SeatRow,
  now: Date,
): Promise<string[] | null> {
  const hostSeat = await holdLobbyHost(executor, code);
  if (hostSeat === null) throw new GameError('not-in-lobby');
  const leave = decideLobbyLeave(
    { hostSeat, seats: await listSeats(executor, code) },
    seat.seatIndex,
  );
  if (leave.isClosing) return await closeLobby(executor, code, now);
  await releaseSeat(executor, seat, now);
  if (leave.heir !== null) await updateHostSeat(executor, code, leave.heir);
  return null;
}

export async function leaveLobby(code: string, token: string, now: Date): Promise<void> {
  const left = await retryGameWrite(
    async () =>
      await runInOneTransaction(async (executor) => {
        const game = await getGameOrRefuse(executor, code);
        const seat = await findTokenSeat(executor, game.code, token);
        if (seat === null) throw new GameError('not-a-player');
        const reopened = await applyLobbyLeave(executor, game.code, seat, now);
        if (reopened !== null) return { reopened, loaded: null };
        return {
          reopened: [],
          loaded: await loadGame(executor, await getGameOrRefuse(executor, game.code)),
        };
      }),
  );
  if (left.loaded !== null) await publishLobby(left.loaded);
  for (const finishedCode of left.reopened) await broadcastRematch(finishedCode, null);
}
