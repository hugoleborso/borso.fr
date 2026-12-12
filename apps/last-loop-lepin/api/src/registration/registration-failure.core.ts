import type { TaggedFailure } from '../helpers/observability/error-reporting.core';
import type { RegistrationRefusal } from './registration.types';

const SHOTGUN_TAG = 'shotgun';
const SHOTGUN_REQUEST_REFUSED = 'ShotgunRequestRefused';
const SHOTGUN_COMMIT_CONFLICT = 'ShotgunCommitConflict';
const COMMIT_CONFLICT_TAG_VALUE = 'commit-conflict';

// @FollowsBlueprint core-decision
export function selectShotgunFailure(
  refusal: RegistrationRefusal | null,
  isCommitConflict: boolean,
): TaggedFailure | null {
  if (refusal !== null) return { name: SHOTGUN_REQUEST_REFUSED, tags: { [SHOTGUN_TAG]: refusal } };
  if (isCommitConflict) {
    return { name: SHOTGUN_COMMIT_CONFLICT, tags: { [SHOTGUN_TAG]: COMMIT_CONFLICT_TAG_VALUE } };
  }
  return null;
}

const SEAT_HANDOVER_FAILED = 'SeatHandoverFailed';
const SEAT_HANDOVER_TAG_VALUE = 'handover-failed';

export function buildSeatHandoverFailure(): TaggedFailure {
  return { name: SEAT_HANDOVER_FAILED, tags: { [SHOTGUN_TAG]: SEAT_HANDOVER_TAG_VALUE } };
}

const PAYMENT_TAG = 'payment';
const PAYMENT_REFUSED = 'PaymentMarkRefused';

export function buildPaymentRefusal(refusal: RegistrationRefusal): TaggedFailure {
  return { name: PAYMENT_REFUSED, tags: { [PAYMENT_TAG]: refusal } };
}
