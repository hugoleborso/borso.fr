import { randomUUID } from 'node:crypto';
import { retryOnConflictAbort } from '@borso/shared/persistence/database/conflict-abort';
import { GameError } from '../helpers/errors/game-error.types';
import { broadcastRematch } from '../realtime/realtime.service';
import {
  didClaimRematch,
  didClaimSeat,
  findGameGroupId,
  listSeats,
  runInOneTransaction,
} from './games.repository';
import { CONFLICT_RETRIES, findTokenSeat, getGameOrRefuse } from './games.service';
import { insertGameWithFreeCode } from './lobby.service';
import { buildRematchSeats, refuseRematch } from './rematch.core';

const SERIALIZATION_FAILURE = '40001';

class RematchTakenError extends Error {
  override readonly name = 'RematchTakenError';
  readonly code = SERIALIZATION_FAILURE;
}

export interface RematchAnswer {
  readonly code: string;
}

interface RematchClaim {
  readonly finishedCode: string;
  readonly rematchCode: string;
  readonly isNew: boolean;
}

// @FollowsBlueprint service-orchestration
export async function startRematch(code: string, token: string, now: Date): Promise<RematchAnswer> {
  const claim = await retryOnConflictAbort(
    async () =>
      await runInOneTransaction(async (executor): Promise<RematchClaim> => {
        const game = await getGameOrRefuse(executor, code);
        const seat = await findTokenSeat(executor, game.code, token);
        if (seat === null) throw new GameError('not-a-player');
        const refusal = refuseRematch(game.status, seat.seatIndex === game.hostSeat);
        if (refusal !== null) throw new GameError(refusal);
        if (game.rematchCode !== null) {
          return { finishedCode: game.code, rematchCode: game.rematchCode, isNew: false };
        }
        const settings = { ...game.settings, mapSeed: randomUUID() };
        const rematch = await insertGameWithFreeCode(
          executor,
          settings,
          now,
          game.hostSeat,
          await findGameGroupId(executor, game.code),
        );
        for (const copied of buildRematchSeats(
          await listSeats(executor, game.code),
          rematch.code,
        )) {
          await didClaimSeat(executor, copied);
        }
        const isClaimed = await didClaimRematch(executor, game.code, rematch.code);
        if (!isClaimed) throw new RematchTakenError(`Game ${game.code} already has a rematch`);
        return { finishedCode: game.code, rematchCode: rematch.code, isNew: true };
      }),
    CONFLICT_RETRIES,
  );
  if (claim.isNew) await broadcastRematch(claim.finishedCode, claim.rematchCode);
  return { code: claim.rematchCode };
}
