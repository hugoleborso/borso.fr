import { describe, expect, it } from 'vitest';
import {
  isAlertsSwitchLocked,
  type PushCapabilities,
  selectAlertsNoteKey,
  selectAlertsState,
} from './push-permission.core';

const ANDROID: PushCapabilities = {
  display: { userAgent: 'Android', maxTouchPoints: 5, isStandalone: false },
  canReceivePush: true,
  notificationPermission: 'default',
};
const SAFARI: PushCapabilities = {
  display: { userAgent: 'iPhone', maxTouchPoints: 5, isStandalone: false },
  canReceivePush: false,
  notificationPermission: 'default',
};

// @FollowsBlueprint test-pure-unit
describe('selectAlertsState', () => {
  it('asks an iPhone to install the app before anything else', () => {
    expect(selectAlertsState(SAFARI, false)).toBe('needs-install');
  });

  it('says a browser with no push cannot be alerted', () => {
    expect(selectAlertsState({ ...ANDROID, canReceivePush: false }, false)).toBe('unsupported');
  });

  it('shows the refusal of the browser over a subscription it no longer serves', () => {
    expect(selectAlertsState({ ...ANDROID, notificationPermission: 'denied' }, true)).toBe(
      'blocked',
    );
  });

  it('follows the subscription of the device otherwise', () => {
    expect(selectAlertsState(ANDROID, false)).toBe('off');
    expect(selectAlertsState({ ...ANDROID, notificationPermission: 'granted' }, true)).toBe('on');
  });
});

describe('the switch', () => {
  it('locks and says why only when a tap could change nothing', () => {
    const states = ['needs-install', 'unsupported', 'blocked', 'on', 'off'] as const;
    expect(states.map(isAlertsSwitchLocked)).toEqual([false, true, true, false, false]);
    expect(states.map(selectAlertsNoteKey)).toEqual([
      null,
      'alerts.unsupported',
      'alerts.blocked',
      null,
      null,
    ]);
  });
});
