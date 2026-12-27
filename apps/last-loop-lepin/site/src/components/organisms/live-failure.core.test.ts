import { describe, expect, it } from 'vitest';
import { selectLiveFailureKey } from './live-failure.core';

// @FollowsBlueprint test-pure-unit
describe('selectLiveFailureKey', () => {
  const everything = { hasFollowFailed: true, hasSheetAlertFailed: true, isSheetOpen: false };
  const nothing = { hasFollowFailed: false, hasSheetAlertFailed: false, isSheetOpen: false };

  it('says the failure of the latest action alone', () => {
    expect(selectLiveFailureKey('follow', everything)).toBe('follow.failed');
    expect(selectLiveFailureKey('sheet-alert', everything)).toBe('push.failed');
    expect(selectLiveFailureKey('feed-alert', everything)).toBeNull();
    expect(selectLiveFailureKey('punch', everything)).toBeNull();
  });

  it('says nothing when the latest action did not fail', () => {
    expect(selectLiveFailureKey('follow', { ...nothing, hasSheetAlertFailed: true })).toBeNull();
    expect(selectLiveFailureKey('sheet-alert', { ...nothing, hasFollowFailed: true })).toBeNull();
  });

  it('leaves the alerts to the sheet while it is open', () => {
    expect(selectLiveFailureKey('sheet-alert', { ...everything, isSheetOpen: true })).toBeNull();
  });
});
