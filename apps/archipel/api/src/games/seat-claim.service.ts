import { randomUUID } from 'node:crypto';
import type { SeatIndex } from '@domain/game-settings.types';
import { chooseSeatColour } from '@domain/seat-colour.core';
import type { DatabaseExecutor } from '../database/client';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';
import { describeGameEvent } from '../play/game-event.core';
import {
  findOpenSeat,
  type LoadedGame,
  type SeatedAnswer,
  type StoredGame,
} from './game-answer.core';
import {
  didClaimSeat,
  didHoldLobby,
  joinGroupOfGame,
  listSeats,
  runInOneTransaction,
} from './games.repository';
import type { JoinGameInput } from './games.schema';
import {
  describeGame,
  getGameOrRefuse,
  loadGame,
  publishLobby,
  retryGameWrite,
} from './games.service';
import type { SeatPlayer } from './lobby.service';
import { hashPlayerToken } from './player-token.utils';
import { findSeatOfPlayer, issueSeatToken } from './seat-token.repository';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

interface ClaimedSeat {
  readonly seat: SeatIndex;
  readonly isNew: boolean;
}

// @FollowsBlueprint service-orchestration
async function openSeatOfPlayer(
  executor: DatabaseExecutor,
  code: string,
  playerId: string | null,
  tokenHash: string,
  now: Date,
): Promise<SeatIndex | null> {
  if (playerId === null) return null;
  const held = await findSeatOfPlayer(executor, code, playerId);
  if (held === null) return null;
  await issueSeatToken(executor, {
    gameCode: code,
    tokenHash,
    seatIndex: held.seatIndex,
    issuedAt: now,
  });
  return held.seatIndex;
}

async function openSeatStillHeld(
  executor: DatabaseExecutor,
  code: string,
  playerId: string | null,
  tokenHash: string,
  now: Date,
): Promise<SeatIndex | null> {
  if (playerId === null || (await findSeatOfPlayer(executor, code, playerId)) === null) return null;
  await didHoldLobby(executor, code);
  return await openSeatOfPlayer(executor, code, playerId, tokenHash, now);
}

async function claimJoiningSeat(
  executor: DatabaseExecutor,
  game: StoredGame,
  nickname: string,
  tokenHash: string,
  now: Date,
  player: SeatPlayer,
): Promise<ClaimedSeat | null> {
  const isLobby = await didHoldLobby(executor, game.code);
  const held = await openSeatOfPlayer(executor, game.code, player.playerId, tokenHash, now);
  if (held !== null) return { seat: held, isNew: false };
  if (!isLobby) return null;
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
  return { seat, isNew: true };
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
        const claimed = await claimJoiningSeat(
          executor,
          game,
          input.nickname,
          hashPlayerToken(seatToken),
          now,
          player,
        );
        return { claimed, loaded: await loadGame(executor, game) };
      }),
  );
  const isNewcomer = joined.claimed?.isNew === true;
  addWideEventFields({ 'seat.is_new': isNewcomer });
  if (isNewcomer) {
    recordProductEvent(describeGameEvent('seat_claimed', joined.loaded.game.settings));
    await publishLobby(joined.loaded);
  }
  return await describeSeated(joined.loaded, joined.claimed?.seat ?? null, seatToken);
}

async function describeSeated(
  loaded: LoadedGame,
  seat: SeatIndex | null,
  seatToken: string,
): Promise<SeatedAnswer> {
  addWideEventFields({ 'game.seat_index': seat, 'seat.is_spectator': seat === null });
  return seat === null
    ? { ...(await describeGame(loaded, { kind: 'spectator' })), seatToken: null }
    : { ...(await describeGame(loaded, { kind: 'seat', seat })), seatToken };
}

export async function openOwnSeat(
  code: string,
  playerId: string | null,
  now: Date,
): Promise<SeatedAnswer> {
  const seatToken = randomUUID();
  const opened = await retryGameWrite(
    async () =>
      await runInOneTransaction(async (executor) => {
        const game = await getGameOrRefuse(executor, code);
        const tokenHash = hashPlayerToken(seatToken);
        const seat = await openSeatStillHeld(executor, game.code, playerId, tokenHash, now);
        return { seat, loaded: await loadGame(executor, game) };
      }),
  );
  return await describeSeated(opened.loaded, opened.seat, seatToken);
}
