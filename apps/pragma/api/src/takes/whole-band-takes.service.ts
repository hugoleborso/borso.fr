import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { orderCommentsByTime } from './takes.core';
import { listAllComments } from './takes.repository';
import type { TakeCommentView } from './takes.types';

// @FollowsBlueprint service-read-model
export async function getAllTakeComments(): Promise<TakeCommentView[]> {
  const comments = await listAllComments();
  addWideEventFields({ 'take_comment.listed': comments.length });
  return orderCommentsByTime(comments);
}
