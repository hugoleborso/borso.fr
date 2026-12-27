import type { ActionRecord, RandomOutcome } from '../action.types';
import type { SeatIndex } from '../game-settings.types';
import type { Viewer } from './seat-view.types';

export function readActorSeat(record: ActionRecord): SeatIndex | null {
  // Stryker disable next-line ConditionalExpression,StringLiteral: equivalent mutant, a clock actor has no seat, so the mutant reads undefined, which equals no reader exactly like null.
  return record.actor.kind === 'clock' ? null : record.actor.seat;
}

function hideOutcome(
  outcome: RandomOutcome,
  actor: SeatIndex | null,
  reader: SeatIndex | null,
): RandomOutcome {
  const isActor = reader !== null && reader === actor;
  const { developmentCard, progressCards, stolenCards, ...publicDraws } = outcome;
  return {
    ...publicDraws,
    ...(developmentCard !== undefined && isActor ? { developmentCard } : {}),
    ...(progressCards === undefined
      ? {}
      : { progressCards: progressCards.filter((draw) => draw.seat === reader) }),
    ...(stolenCards === undefined
      ? {}
      : { stolenCards: stolenCards.filter((stolen) => isActor || stolen.victim === reader) }),
  };
}

function hideAction(action: ActionRecord['action']): ActionRecord['action'] {
  switch (action.type) {
    case 'give-cards':
    case 'take-cards':
      return { ...action, cards: {} };
    case 'give-commodity':
      return { ...action, commodity: null };
    case 'take-progress-card':
    case 'discard-progress-card':
      return { ...action, card: null };
    default:
      return action;
  }
}

// @FollowsBlueprint core-view-hiding-what-only-one-reader-may-see
export function buildRecordView(record: ActionRecord, viewer: Viewer): ActionRecord {
  if (viewer.kind === 'replay') return record;
  // Stryker disable next-line ConditionalExpression: equivalent mutant, a spectator has no seat, so the mutant reads undefined, which matches no actor, victim or drawer exactly like null.
  const reader = viewer.kind === 'seat' ? viewer.seat : null;
  const actor = readActorSeat(record);
  const action = reader !== null && reader === actor ? record.action : hideAction(record.action);
  if (record.outcome === null && action === record.action) return record;
  const outcome = record.outcome === null ? null : hideOutcome(record.outcome, actor, reader);
  return { ...record, action, outcome };
}

export function buildLogView(records: readonly ActionRecord[], viewer: Viewer): ActionRecord[] {
  return records.map((record) => buildRecordView(record, viewer));
}

const MILLISECONDS_PER_SECOND = 1000;

export function measureRecordedSeconds(records: readonly Pick<ActionRecord, 'at'>[]): number {
  const [first, ...rest] = records;
  if (first === undefined) return 0;
  const last = rest.at(-1) ?? first;
  return Math.round((Date.parse(last.at) - Date.parse(first.at)) / MILLISECONDS_PER_SECOND);
}
