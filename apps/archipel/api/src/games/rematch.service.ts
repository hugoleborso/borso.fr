import { randomUUID } from 'node:crypto';
import type { GameSettings } from '@domain/game-settings.types';
import { GameError } from '../helpers/errors/game-error.types';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';
import { describeGameEvent } from '../play/game-event.core';
import { broadcastRematch } from '../realtime/realtime.service';
import {
  didClaimRematch,
  didClaimSeat,
  findGameGroupId,
  listSeats,
  runInOneTransaction,
} from './games.repository';
import { findTokenSeat, getGameOrRefuse, retryGameWrite } from './games.service';
import { insertGameWithFreeCode } from './lobby.service';
import { buildRematchSeats, refuseRematch } from './rematch.core';
import { copySeatTokens } from './seat-token.repository';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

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
  readonly settings: GameSettings;
}

// @FollowsBlueprint service-orchestration
export async function startRematch(code: string, token: string, now: Date): Promise<RematchAnswer> {
  const claim = await retryGameWrite(
    async () =>
      await runInOneTransaction(async (executor): Promise<RematchClaim> => {
        const game = await getGameOrRefuse(executor, code);
        const seat = await findTokenSeat(executor, game.code, token);
        if (seat === null) throw new GameError('not-a-player');
        const refusal = refuseRematch(game.status, seat.seatIndex === game.hostSeat);
        if (refusal !== null) throw new GameError(refusal);
        if (game.rematchCode !== null) {
          return {
            finishedCode: game.code,
            rematchCode: game.rematchCode,
            isNew: false,
            settings: game.settings,
          };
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
        await copySeatTokens(executor, game.code, rematch.code);
        const isClaimed = await didClaimRematch(executor, game.code, rematch.code);
        if (!isClaimed) throw new RematchTakenError(`Game ${game.code} already has a rematch`);
        return {
          finishedCode: game.code,
          rematchCode: rematch.code,
          isNew: true,
          settings: rematch.settings,
        };
      }),
  );
  addWideEventFields({
    'rematch.is_new': claim.isNew,
    'rematch.map_seed': claim.isNew ? claim.settings.mapSeed : null,
  });
  if (claim.isNew) {
    recordProductEvent(describeGameEvent('game_created', claim.settings));
    await broadcastRematch(claim.finishedCode, claim.rematchCode);
  }
  return { code: claim.rematchCode };
}
