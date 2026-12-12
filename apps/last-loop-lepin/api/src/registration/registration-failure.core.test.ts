import { describe, expect, it } from 'vitest';
import {
  buildPaymentRefusal,
  buildSeatHandoverFailure,
  selectShotgunFailure,
} from './registration-failure.core';

// @FollowsBlueprint test-pure-unit
describe('selectShotgunFailure', () => {
  it('tags a refused click with its reason, even when it also conflicted', () => {
    expect(selectShotgunFailure('already-registered', true)).toEqual({
      name: 'ShotgunRequestRefused',
      tags: { shotgun: 'already-registered' },
    });
  });

  it('tags a click whose commit kept conflicting', () => {
    expect(selectShotgunFailure(null, true)).toEqual({
      name: 'ShotgunCommitConflict',
      tags: { shotgun: 'commit-conflict' },
    });
  });

  it('tags nothing for any other failure', () => {
    expect(selectShotgunFailure(null, false)).toBeNull();
  });
});

describe('buildSeatHandoverFailure', () => {
  it('tags a failed seat handover for the shotgun alert', () => {
    expect(buildSeatHandoverFailure()).toEqual({
      name: 'SeatHandoverFailed',
      tags: { shotgun: 'handover-failed' },
    });
  });
});

describe('buildPaymentRefusal', () => {
  it('tags a refused payment with its reason', () => {
    expect(buildPaymentRefusal('seat-expired')).toEqual({
      name: 'PaymentMarkRefused',
      tags: { payment: 'seat-expired' },
    });
  });
});
