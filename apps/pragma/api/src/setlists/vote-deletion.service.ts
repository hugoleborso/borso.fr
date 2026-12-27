import type { DatabaseExecutor } from '../database/client';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { deleteVotesOfMember, deleteVotesOfSong } from './voting.repository';

// @FollowsBlueprint service-passthrough
export async function deleteVotesOfDeletedMember(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  addWideEventFields({ 'vote.deleted': await deleteVotesOfMember(executor, memberId) });
}

export async function deleteVotesOfDeletedSong(
  executor: DatabaseExecutor,
  songId: string,
): Promise<void> {
  addWideEventFields({ 'vote.deleted': await deleteVotesOfSong(executor, songId) });
}
