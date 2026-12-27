import type { DeletionOutcome } from '../helpers/persistence/deletion.core';
import type { SeenValues } from '@borso/shared/persistence/database/seen-change';

import { notifyBand, type WriteActor } from '../notifications/notifications.service';
import { findSongById } from '../songs/songs.service';
import {
  deleteTransitionComment,
  listTransitionComments,
  type TransitionCommentRow,
  upsertTransitionComment,
} from './transitions.repository';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
export { findTransitionComment } from './transitions.repository';

// @FollowsBlueprint service-passthrough
export async function getTransitionComments(): Promise<TransitionCommentRow[]> {
  const comments = await listTransitionComments();
  addWideEventFields({ 'transition.listed': comments.length });
  return comments;
}

async function notifyTransitionChanged(
  songAId: string,
  songBId: string,
  actor: WriteActor,
): Promise<void> {
  const [songA, songB] = await Promise.all([findSongById(songAId), findSongById(songBId)]);
  if (songA === null || songB === null) return;
  await notifyBand({
    kind: 'transition-changed',
    actorMemberId: actor.memberId,
    songAId,
    songATitle: songA.title,
    songBId,
    songBTitle: songB.title,
  });
}

// @FollowsBlueprint service-orchestration
export async function saveTransitionComment(
  songAId: string,
  songBId: string,
  note: { readonly comment: string; readonly seen?: SeenValues | undefined },
  actor: WriteActor,
): Promise<void> {
  addWideEventFields({ 'transition.song_a_id': songAId, 'transition.song_b_id': songBId });
  await upsertTransitionComment(songAId, songBId, note, actor.now);
  await notifyTransitionChanged(songAId, songBId, actor);
}

export async function removeTransitionComment(
  songAId: string,
  songBId: string,
): Promise<DeletionOutcome> {
  addWideEventFields({ 'transition.song_a_id': songAId, 'transition.song_b_id': songBId });
  return await deleteTransitionComment(songAId, songBId);
}
