import { describe, expect, it } from 'vitest';
import { ALERTS_FAILURE } from './admin-errors.core';
import { buildRefusal, joinRefusal } from './send-refusal.core';
import { selectLiveFailure } from './live-failure.core';

const followRefusal = joinRefusal(
  null,
  buildRefusal(null, { fact: 'follow:alice', name: 'Alice' }, () => 'follow.failed'),
);
const punchRefusal = joinRefusal(
  null,
  buildRefusal(null, { fact: 'punch:bruno', name: 'Bruno' }, () => 'self-punch.interrupted'),
);

// @FollowsBlueprint test-pure-unit
describe('selectLiveFailure', () => {
  const everything = {
    followRefusal,
    punchRefusal,
    hasSheetAlertFailed: true,
    isDialogOpen: false,
  };
  const nothing = {
    followRefusal: null,
    punchRefusal: null,
    hasSheetAlertFailed: false,
    isDialogOpen: false,
  };

  it('says the failure of the latest action alone', () => {
    expect(selectLiveFailure('follow', everything)).toBe(followRefusal);
    expect(selectLiveFailure('sheet-alert', everything)).toBe(ALERTS_FAILURE);
    expect(selectLiveFailure('feed-alert', everything)).toBeNull();
    expect(selectLiveFailure('punch', everything)).toBe(punchRefusal);
  });

  it('says nothing when the latest action did not fail', () => {
    expect(selectLiveFailure('follow', { ...everything, followRefusal: null })).toBeNull();
    expect(selectLiveFailure('sheet-alert', { ...nothing, followRefusal })).toBeNull();
    expect(selectLiveFailure('punch', { ...everything, punchRefusal: null })).toBeNull();
  });

  it('leaves a punch and the alerts to their dialog while it is open', () => {
    const inDialog = { ...everything, isDialogOpen: true };
    expect(selectLiveFailure('punch', inDialog)).toBeNull();
    expect(selectLiveFailure('sheet-alert', inDialog)).toBeNull();
  });

  it('writes the failure of the alerts with the key of its sentence', () => {
    expect(ALERTS_FAILURE.key).toBe('push.failed');
  });
});
