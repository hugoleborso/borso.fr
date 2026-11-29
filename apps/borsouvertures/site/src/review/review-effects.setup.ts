import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { recordProductEvent } from '@/observability/error-reporting.adapter';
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

// @FollowsBlueprint machine-impure-edge
export const reviewEffects: ReviewMachineOptions = {
  readNow,
  readUtcOffsetMinutes,
  readDeviceId: readThisDeviceId,
  buildEventId: buildUuid,
  storeReviewEvent: appendReviewEvent,
  recordProductEvent,
  scheduleTimeout: (callback, delayMilliseconds) => {
    setTimeout(callback, delayMilliseconds);
  },
};
