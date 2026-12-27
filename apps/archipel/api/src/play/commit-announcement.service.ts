import type { ActionRecord, Actor, Refusal } from '@domain/action.types';
import { describePlayedLog, type LoadedGame } from '../games/games.service';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';
import { addWideEventFields, countInWideEvent } from '../helpers/observability/wide-event.adapter';
import { broadcastGame, readPresenceOf } from '../realtime/realtime.service';
import { withScheduledDeadlines } from './due-work.core';
import { listRecordEvents } from './game-event.core';

export interface Commit {
  readonly seen: LoadedGame;
  readonly loaded: LoadedGame;
  readonly isApplied: boolean;
  readonly refusal: Refusal | null;
  readonly actor: Actor | null;
}

function listFreshRecords({ seen, loaded }: Commit): readonly ActionRecord[] {
  return loaded.records.slice(seen.records.length);
}

function recordCommittedEvents({ game, records }: LoadedGame): void {
  const record = records.at(-1);
  if (record === undefined) return;
  for (const event of listRecordEvents(record, game.status, game.settings)) {
    recordProductEvent(event);
  }
}

async function broadcastCommitted(committed: Commit): Promise<void> {
  const { game, state, records } = committed.loaded;
  const presence = await readPresenceOf(game.code);
  await broadcastGame(
    describePlayedLog(committed.loaded),
    withScheduledDeadlines(state, presence.absences, records),
    listFreshRecords(committed),
  );
}

// @FollowsBlueprint service-orchestration
export async function announceCommit(committed: Commit): Promise<void> {
  const fresh = listFreshRecords(committed);
  countInWideEvent('play.records_applied', fresh.length);
  addWideEventFields({
    'play.records': fresh.map(({ at, actor, action }) => `${at} ${actor.kind} ${action.type}`),
    'play.actor': committed.actor?.kind,
    'play.refusal': committed.refusal,
    'game.revision': committed.loaded.state.revision,
  });
  if (!committed.isApplied) return;
  recordCommittedEvents(committed.loaded);
  await broadcastCommitted(committed);
}
