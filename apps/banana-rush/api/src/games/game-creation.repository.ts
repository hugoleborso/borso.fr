import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import type { DatabaseTransaction } from '../database/client';
import { getDatabase } from '../database/client';
import type { GameRow } from './games.repository';
import {
  avatarClaimTable,
  gameTable,
  joinCodeClaimTable,
  playerTable,
  seatClaimTable,
} from './games.schema';

type PlayerToInsert = typeof playerTable.$inferInsert;

type GameToCreate = Omit<typeof gameTable.$inferInsert, 'id' | 'joinCode'>;

async function didClaimJoinCode(
  transaction: DatabaseTransaction,
  joinCode: string,
  gameId: string,
): Promise<boolean> {
  const written = await transaction
    .insert(joinCodeClaimTable)
    .values({ joinCode, gameId })
    .onConflictDoNothing()
    .returning({ joinCode: joinCodeClaimTable.joinCode });
  return written.length > 0;
}

async function insertGameWithin(
  transaction: DatabaseTransaction,
  values: typeof gameTable.$inferInsert,
): Promise<GameRow> {
  const [row] = await transaction.insert(gameTable).values(values).returning();
  if (row === undefined) throw new Error('insert returned no game row');
  return row;
}

// @FollowsBlueprint repository-owned-transaction-losing-a-race-quietly
export async function insertGameUnlessCodeTaken(
  joinCode: string,
  values: GameToCreate,
): Promise<GameRow | null> {
  const database = getDatabase();
  return await database.transaction(async (transaction) => {
    const gameId = randomUUID();
    if (!(await didClaimJoinCode(transaction, joinCode, gameId))) return null;
    return await insertGameWithin(transaction, { ...values, id: gameId, joinCode });
  });
}

async function insertPlayersWithin(
  transaction: DatabaseTransaction,
  values: readonly PlayerToInsert[],
): Promise<void> {
  if (values.length === 0) return;
  await transaction
    .insert(seatClaimTable)
    .values(values.map((player) => ({ gameId: player.gameId, seatOrder: player.seatOrder })));
  await transaction
    .insert(avatarClaimTable)
    .values(values.map((player) => ({ gameId: player.gameId, avatar: player.avatar })));
  await transaction.insert(playerTable).values([...values]);
}

interface RematchToStart {
  readonly finishedGameId: string;
  readonly joinCode: string;
  readonly game: GameToCreate;
  readonly players: readonly Omit<PlayerToInsert, 'gameId'>[];
}

export type RematchOutcome = 'started' | 'already-announced' | 'code-taken';

class JoinCodeTakenError extends Error {
  override readonly name = 'JoinCodeTakenError';
}

// @FollowsBlueprint repository-owned-transaction-losing-a-race-quietly
export async function startRematchUnlessAnnounced(
  rematch: RematchToStart,
): Promise<RematchOutcome> {
  const database = getDatabase();
  try {
    return await database.transaction(async (transaction): Promise<RematchOutcome> => {
      const announced = await transaction
        .update(gameTable)
        .set({ rematchJoinCode: rematch.joinCode })
        .where(and(eq(gameTable.id, rematch.finishedGameId), isNull(gameTable.rematchJoinCode)))
        .returning({ id: gameTable.id });
      if (announced.length === 0) return 'already-announced';
      const gameId = randomUUID();
      if (!(await didClaimJoinCode(transaction, rematch.joinCode, gameId))) {
        throw new JoinCodeTakenError();
      }
      await insertGameWithin(transaction, {
        ...rematch.game,
        id: gameId,
        joinCode: rematch.joinCode,
      });
      await insertPlayersWithin(
        transaction,
        rematch.players.map((player) => ({ ...player, gameId })),
      );
      return 'started';
    });
  } catch (error) {
    if (error instanceof JoinCodeTakenError) return 'code-taken';
    throw error;
  }
}
