import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { deriveCalendarDay } from '@domain/calendar-day.core';
import type { CardId } from '@domain/review-event.core';
import { recordProductEvent } from '@/observability/error-reporting.adapter';
import { keepReturnFind } from '@/state/appState';
import { readDeviceId } from './device-identity.utils';
import { appendReviewEvent } from './review-log.store';
import type { ReviewMachineOptions } from './review-machine.utils';

export function buildUuid(): string {
  return crypto.randomUUID();
}

export function readThisDeviceId(): string {
  return readDeviceId(deviceStorage, buildUuid);
}

export function readNow(): Date {
  return new Date();
}

export function readUtcOffsetMinutes(): number {
  return -new Date().getTimezoneOffset();
}

export function storeReturnFind(cardId: CardId): void {
  keepReturnFind({ day: deriveCalendarDay(readNow(), readUtcOffsetMinutes()), cardId });
}

// @FollowsBlueprint machine-impure-edge
export const reviewEffects: ReviewMachineOptions = {
  readNow,
  readUtcOffsetMinutes,
  readDeviceId: readThisDeviceId,
  buildEventId: buildUuid,
  storeReviewEvent: appendReviewEvent,
  storeReturnFind,
  recordProductEvent,
  scheduleTimeout: (callback, delayMilliseconds) => {
    setTimeout(callback, delayMilliseconds);
  },
};
