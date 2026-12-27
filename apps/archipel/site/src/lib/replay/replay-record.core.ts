import type { ActionRecord, ActionType } from '@domain/action.types';
import type { DicePair } from '@domain/dice.types';
import type { SeatIndex } from '@domain/game-settings.types';
import { selectNamedSeat } from '@site/lib/named-seat.core';

export const LABELLED_RECORD_TYPES = [
  'place-settlement',
  'place-road',
  'place-city',
  'buy-development-card',
  'play-development-card',
  'roll',
  'discard',
  'move-blocker',
  'steal',
  'offer-trade',
  'answer-trade',
  'confirm-trade',
  'withdraw-trade',
  'trade-with-bank',
  'end-turn',
  'pass-build-window',
  'game-started',
  'seat-taken-over',
  'seat-resumed',
  'build-window-closed',
  'offer-expired',
  'rush-rolled',
] as const;

export type RecordLabel = (typeof LABELLED_RECORD_TYPES)[number] | 'other';

export const RECORD_LABEL_KEY = {
  'place-settlement': 'log.place-settlement',
  'place-road': 'log.place-road',
  'place-city': 'log.place-city',
  'buy-development-card': 'log.buy-development-card',
  'play-development-card': 'log.play-development-card',
  roll: 'log.roll',
  discard: 'log.discard',
  'move-blocker': 'log.move-blocker',
  steal: 'log.steal',
  'offer-trade': 'log.offer-trade',
  'answer-trade': 'log.answer-trade',
  'confirm-trade': 'log.confirm-trade',
  'withdraw-trade': 'log.withdraw-trade',
  'trade-with-bank': 'log.trade-with-bank',
  'end-turn': 'log.end-turn',
  'pass-build-window': 'log.pass-build-window',
  'game-started': 'log.game-started',
  'seat-taken-over': 'log.seat-taken-over',
  'seat-resumed': 'log.seat-resumed',
  'build-window-closed': 'log.build-window-closed',
  'offer-expired': 'log.offer-expired',
  'rush-rolled': 'log.rush-rolled',
  other: 'log.other',
} as const satisfies Record<RecordLabel, string>;

export interface RecordLine {
  readonly revision: number;
  readonly seat: SeatIndex | null;
  readonly label: RecordLabel;
  readonly actionType: ActionType | null;
  readonly dice: DicePair | null;
}

const LABELLED: ReadonlySet<string> = new Set(LABELLED_RECORD_TYPES);
function isRecordLabel(type: string): type is RecordLabel {
  return LABELLED.has(type);
}

function readActionType(action: ActionRecord['action']): ActionType | null {
  switch (action.type) {
    case 'game-started':
    case 'seat-taken-over':
    case 'seat-resumed':
    case 'build-window-closed':
    case 'offer-expired':
    case 'rush-rolled': {
      return null;
    }
    default: {
      return action.type;
    }
  }
}

function selectSubjectSeat(
  record: ActionRecord,
  records: readonly ActionRecord[],
): SeatIndex | null {
  const { action } = record;
  const isAboutItsSeat = action.type === 'seat-taken-over' || action.type === 'seat-resumed';
  return isAboutItsSeat ? action.seat : selectNamedSeat(record, records);
}

// @FollowsBlueprint core-decision
export function describeReplayRecord(
  record: ActionRecord,
  records: readonly ActionRecord[],
): RecordLine {
  const type = record.action.type;
  return {
    revision: record.revision,
    seat: selectSubjectSeat(record, records),
    label: isRecordLabel(type) ? type : 'other',
    actionType: readActionType(record.action),
    dice: record.outcome?.dice ?? null,
  };
}
