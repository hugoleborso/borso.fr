import type { SeatIndex } from '@domain/game-settings.types';
import type { Reaction } from '@domain/views/live-message.types';
import { getGameOrRefuse, readTokenSeat, runGameTransaction } from '../games/games.service';
import { GameError } from '../helpers/errors/game-error.types';
import { broadcastReaction } from '../realtime/realtime.service';
import {
  admitReaction,
  isTargetAtTable,
  listQuietSenders,
  nameReactionSender,
} from './reaction-rate.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const sentAtBySender = new Map<string, readonly number[]>();

export interface ReactionToSend {
  readonly reaction: Reaction;
  readonly target: SeatIndex | null;
}

// @FollowsBlueprint service-orchestration
export async function sendReaction(
  code: string,
  token: string | null,
  sent: ReactionToSend,
  now: Date,
): Promise<void> {
  const game = await runGameTransaction(async (executor) => await getGameOrRefuse(executor, code));
  const isTargetSeated = isTargetAtTable(sent.target, game.settings.seatCount);
  if (!isTargetSeated) throw new GameError('value-out-of-range');
  const seat = token === null ? null : await readTokenSeat(game.code, token);
  const from = seat?.seatIndex ?? null;
  const sender = nameReactionSender(game.code, from);
  for (const quiet of listQuietSenders(sentAtBySender, now.getTime())) {
    sentAtBySender.delete(quiet);
  }
  const admission = admitReaction(sentAtBySender.get(sender) ?? [], now.getTime());
  sentAtBySender.set(sender, admission.sentAt);
  addWideEventFields({
    'reaction.name': sent.reaction,
    'reaction.target_seat': sent.target,
    'reaction.is_admitted': admission.isAdmitted,
  });
  if (!admission.isAdmitted) return;
  await broadcastReaction(game.code, { from, reaction: sent.reaction, target: sent.target });
}
