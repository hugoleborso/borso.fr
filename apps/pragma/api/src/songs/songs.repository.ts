import { desc, eq } from 'drizzle-orm';
import { compositionTable } from '../compositions/compositions.schema';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { type DeletionOutcome, selectDeletionOutcome } from '../helpers/persistence/deletion.core';
import { selectWrittenRow, type WrittenRow } from '../helpers/persistence/written-row.utils';
import { masteryOverrideTable } from '../mastery/mastery.schema';
import { deleteScoreHistoryOfDeletedSong } from '../mastery/mastery.service';
import { setlistEntryTable } from '../setlists/setlists.schema';
import { deleteVotesOfDeletedSong } from '../setlists/vote-deletion.service';
import { deleteTakesOfDeletedSong } from '../takes/takes.service';
import { detachTasksOfSongBeingDeleted } from '../tasks/tasks.service';
import {
  encodeInsert,
  findSongByIdWithin,
  rowToSong,
  SONG_PROJECTION,
  type SongInsertShape,
  type SongRow,
} from './song-row.repository';
import { songTable } from './songs.schema';

async function runInOneSongTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

export async function listSongsNewestFirst(): Promise<SongRow[]> {
  const database = getDatabase();
  const rows = await database
    .select(SONG_PROJECTION)
    .from(songTable)
    .orderBy(desc(songTable.createdAt));
  return rows.map((row) => rowToSong(row));
}

export async function findSongById(id: string): Promise<SongRow | null> {
  return await findSongByIdWithin(getDatabase(), id);
}

export async function findSongByDeezerTrackId(deezerTrackId: string): Promise<SongRow | null> {
  const database = getDatabase();
  const rows = await database
    .select(SONG_PROJECTION)
    .from(songTable)
    .where(eq(songTable.deezerTrackId, deezerTrackId))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : rowToSong(row);
}

export async function insertSong(values: SongInsertShape): Promise<WrittenRow<SongRow>> {
  return await insertSongOnceWithin(getDatabase(), values);
}

export async function insertSongWithin(
  executor: DatabaseExecutor,
  values: SongInsertShape,
): Promise<SongRow> {
  const written = await insertSongOnceWithin(executor, values);
  return written.row;
}

// @FollowsBlueprint repository-idempotent-upsert
async function insertSongOnceWithin(
  executor: DatabaseExecutor,
  values: SongInsertShape,
): Promise<WrittenRow<SongRow>> {
  const [row] = await executor
    .insert(songTable)
    .values(encodeInsert(values))
    .onConflictDoNothing({ target: songTable.id })
    .returning(SONG_PROJECTION);
  return await selectWrittenRow(
    row === undefined ? undefined : rowToSong(row),
    async () => await findSongByIdWithin(executor, values.id ?? ''),
  );
}

export interface SongDeletion {
  readonly outcome: DeletionOutcome;
  readonly takeObjectKeys: readonly string[];
}

export async function deleteSongWithCascade(id: string): Promise<SongDeletion> {
  return await runInOneSongTransaction(async (transaction) => {
    const deleted = await transaction
      .delete(songTable)
      .where(eq(songTable.id, id))
      .returning({ id: songTable.id });
    await transaction.delete(masteryOverrideTable).where(eq(masteryOverrideTable.songId, id));
    await deleteScoreHistoryOfDeletedSong(transaction, id);
    await transaction.delete(setlistEntryTable).where(eq(setlistEntryTable.songId, id));
    await deleteVotesOfDeletedSong(transaction, id);
    await detachTasksOfSongBeingDeleted(transaction, id);
    await transaction
      .update(compositionTable)
      .set({ songId: null })
      .where(eq(compositionTable.songId, id));
    const takeObjectKeys = await deleteTakesOfDeletedSong(transaction, id);
    return { outcome: selectDeletionOutcome(deleted.length), takeObjectKeys };
  });
}
