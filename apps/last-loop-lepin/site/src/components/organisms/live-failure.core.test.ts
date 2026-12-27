import { describe, expect, it } from 'vitest';
import { selectLiveFailureKey } from './live-failure.core';

// @FollowsBlueprint test-pure-unit
describe('selectLiveFailureKey', () => {
  const everything = {
    hasFollowFailed: true,
    hasSheetAlertFailed: true,
    punchFailureKey: 'self-punch.interrupted',
    isDialogOpen: false,
  } as const;
  const nothing = {
    hasFollowFailed: false,
    hasSheetAlertFailed: false,
    punchFailureKey: null,
    isDialogOpen: false,
  } as const;

  it('says the failure of the latest action alone', () => {
    expect(selectLiveFailureKey('follow', everything)).toBe('follow.failed');
    expect(selectLiveFailureKey('sheet-alert', everything)).toBe('push.failed');
    expect(selectLiveFailureKey('feed-alert', everything)).toBeNull();
    expect(selectLiveFailureKey('punch', everything)).toBe('self-punch.interrupted');
  });

  it('says nothing when the latest action did not fail', () => {
    expect(selectLiveFailureKey('follow', { ...nothing, hasSheetAlertFailed: true })).toBeNull();
    expect(selectLiveFailureKey('sheet-alert', { ...nothing, hasFollowFailed: true })).toBeNull();
    expect(selectLiveFailureKey('punch', nothing)).toBeNull();
  });

  it('leaves a punch to its dialog while it is open', () => {
    expect(selectLiveFailureKey('punch', { ...everything, isDialogOpen: true })).toBeNull();
  });

  it('leaves the alerts to the sheet while it is open', () => {
    expect(selectLiveFailureKey('sheet-alert', { ...everything, isDialogOpen: true })).toBeNull();
  });
});
