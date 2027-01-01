import { describe, expect, it } from 'vitest';
import {
  describePushBell,
  isOpenedFromHomeScreen,
  type PushBellFactsRead,
  isPushBellOn,
  isPushBellPressable,
  selectPushBellAction,
  selectPushBellScope,
  type PushCapabilities,
  selectPushBellLabelKey,
  selectPushBellLook,
  selectPushBellState,
  selectPushLocale,
  selectPushPermission,
  shouldExplainHomeScreen,
} from './push-permission.core';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const IPAD_AS_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
const ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';

const CHROME_ON_ANDROID: PushCapabilities = {
  hasPushManager: true,
  hasServiceWorker: true,
  hasNotification: true,
  userAgent: ANDROID,
  maxTouchPoints: 5,
  isStandalone: false,
  notificationPermission: 'default',
};

const SAFARI_ON_IPHONE: PushCapabilities = {
  ...CHROME_ON_ANDROID,
  hasPushManager: false,
  hasNotification: false,
  userAgent: IPHONE,
};

// @FollowsBlueprint test-pure-unit
describe('selectPushPermission', () => {
  it('asks an iPhone in Safari to add the site to the Home Screen first', () => {
    expect(selectPushPermission(SAFARI_ON_IPHONE)).toBe('needs-home-screen');
  });

  it('tells an iPad that reports itself as a Mac the same', () => {
    expect(
      selectPushPermission({ ...CHROME_ON_ANDROID, userAgent: IPAD_AS_MAC, maxTouchPoints: 5 }),
    ).toBe('needs-home-screen');
  });

  it('treats a Mac with no touch screen as a desktop browser', () => {
    expect(
      selectPushPermission({ ...CHROME_ON_ANDROID, userAgent: IPAD_AS_MAC, maxTouchPoints: 0 }),
    ).toBe('ask');
  });

  it('needs more than one touch point to read a Mac as an iPad', () => {
    expect(
      selectPushPermission({ ...CHROME_ON_ANDROID, userAgent: IPAD_AS_MAC, maxTouchPoints: 1 }),
    ).toBe('ask');
  });

  it('lets an iPhone opened from the Home Screen ask', () => {
    expect(
      selectPushPermission({
        ...CHROME_ON_ANDROID,
        userAgent: IPHONE,
        isStandalone: true,
      }),
    ).toBe('ask');
  });

  it('says so when the browser lacks any part of Web Push', () => {
    expect(selectPushPermission({ ...CHROME_ON_ANDROID, hasPushManager: false })).toBe(
      'unsupported',
    );
    expect(selectPushPermission({ ...CHROME_ON_ANDROID, hasServiceWorker: false })).toBe(
      'unsupported',
    );
    expect(selectPushPermission({ ...CHROME_ON_ANDROID, hasNotification: false })).toBe(
      'unsupported',
    );
  });

  it('follows the browser permission otherwise', () => {
    expect(selectPushPermission(CHROME_ON_ANDROID)).toBe('ask');
    expect(selectPushPermission({ ...CHROME_ON_ANDROID, notificationPermission: 'granted' })).toBe(
      'granted',
    );
    expect(selectPushPermission({ ...CHROME_ON_ANDROID, notificationPermission: 'denied' })).toBe(
      'denied',
    );
  });
});

describe('the push bell', () => {
  it('shows a pending save first, then what the browser forbids, then whether the device is on', () => {
    expect(selectPushBellState({ permission: 'denied', isSubscribed: true, isPending: true })).toBe(
      'pending',
    );
    expect(
      selectPushBellState({ permission: 'unsupported', isSubscribed: false, isPending: false }),
    ).toBe('unsupported');
    expect(
      selectPushBellState({ permission: 'denied', isSubscribed: true, isPending: false }),
    ).toBe('blocked');
    expect(
      selectPushBellState({ permission: 'granted', isSubscribed: true, isPending: false }),
    ).toBe('on');
    expect(
      selectPushBellState({
        permission: 'needs-home-screen',
        isSubscribed: false,
        isPending: false,
      }),
    ).toBe('off');
  });

  it('names each state, saying what turning it on brings', () => {
    const states = ['off', 'on', 'pending', 'blocked', 'unsupported'] as const;
    expect(states.map((state) => selectPushBellLabelKey('shotgun-opening', state))).toEqual([
      'push.bell.off-opening',
      'push.bell.on-opening',
      'push.bell.pending',
      'push.bell.blocked',
      'push.bell.unsupported',
    ]);
    expect(states.map((state) => selectPushBellLabelKey('my-registration', state))).toEqual([
      'push.bell.off-registration',
      'push.bell.on-registration',
      'push.bell.pending',
      'push.bell.blocked',
      'push.bell.unsupported',
    ]);
  });

  it('looks lit only while on', () => {
    expect(
      (['off', 'on', 'pending', 'blocked', 'unsupported'] as const).map(selectPushBellLook),
    ).toEqual(['off', 'on', 'off', 'off', 'off']);
  });

  it('can be pressed only to turn alerts on or off', () => {
    expect(
      (['off', 'on', 'pending', 'blocked', 'unsupported'] as const).map(isPushBellPressable),
    ).toEqual([true, true, false, false, false]);
  });

  it('explains the Home Screen step only to an iPhone outside it', () => {
    expect(shouldExplainHomeScreen('needs-home-screen')).toBe(true);
    expect(shouldExplainHomeScreen('ask')).toBe(false);
  });
});

describe('selectPushLocale', () => {
  it('writes the pushes in English for an English page, and in French otherwise', () => {
    expect(selectPushLocale('en')).toBe('en');
    expect(selectPushLocale('EN-gb')).toBe('en');
    expect(selectPushLocale('fr')).toBe('fr');
    expect(selectPushLocale('de')).toBe('fr');
  });
});

describe('what the bell turns on and off', () => {
  it('before the opening, turns the opening push on and off and keeps the device', () => {
    expect(selectPushBellScope('unscheduled')).toBe('shotgun-opening');
    expect(selectPushBellScope('before-opening')).toBe('shotgun-opening');
    expect(isPushBellOn('shotgun-opening', null)).toBe(false);
    expect(isPushBellOn('shotgun-opening', { wantsShotgunOpening: false })).toBe(false);
    expect(isPushBellOn('shotgun-opening', { wantsShotgunOpening: true })).toBe(true);
    expect(selectPushBellAction('shotgun-opening', false)).toEqual({
      kind: 'save',
      wantsShotgunOpening: true,
    });
    expect(selectPushBellAction('shotgun-opening', true)).toEqual({
      kind: 'save',
      wantsShotgunOpening: false,
    });
  });

  it('after the opening, subscribes the device to its runner pushes or removes it', () => {
    expect(selectPushBellScope('open')).toBe('my-registration');
    expect(isPushBellOn('my-registration', null)).toBe(false);
    expect(isPushBellOn('my-registration', { wantsShotgunOpening: false })).toBe(true);
    expect(selectPushBellAction('my-registration', false)).toEqual({
      kind: 'save',
      wantsShotgunOpening: null,
    });
    expect(selectPushBellAction('my-registration', true)).toEqual({ kind: 'remove' });
  });
});

describe('describePushBell', () => {
  const FACTS: PushBellFactsRead = {
    scope: 'shotgun-opening',
    capabilities: CHROME_ON_ANDROID,
    subscription: null,
    isPending: false,
    hasFailed: false,
    isLatestAction: true,
  };

  it('offers a bell that is off, then one that is on', () => {
    expect(describePushBell(FACTS)).toEqual({
      state: 'off',
      isOn: false,
      isPressable: true,
      isHomeScreenStepMissing: false,
      action: selectPushBellAction('shotgun-opening', false),
      isFailureShown: false,
    });
    const capabilities = { ...CHROME_ON_ANDROID, notificationPermission: 'granted' } as const;
    const subscription = { wantsShotgunOpening: true };
    expect(describePushBell({ ...FACTS, capabilities, subscription })).toMatchObject({
      state: 'on',
      isOn: true,
      action: selectPushBellAction('shotgun-opening', true),
    });
  });

  it('holds the bell while its choice leaves', () => {
    expect(describePushBell({ ...FACTS, isPending: true })).toMatchObject({
      state: 'pending',
      isPressable: false,
    });
  });

  it('explains the Home Screen to an iPhone in Safari', () => {
    const view = describePushBell({ ...FACTS, capabilities: SAFARI_ON_IPHONE });
    expect(view.isHomeScreenStepMissing).toBe(true);
  });

  it('shows a failure only while it is the last thing the person did', () => {
    expect(describePushBell({ ...FACTS, hasFailed: true }).isFailureShown).toBe(true);
    expect(
      describePushBell({ ...FACTS, hasFailed: true, isLatestAction: false }).isFailureShown,
    ).toBe(false);
  });
});

describe('isOpenedFromHomeScreen', () => {
  it('trusts either sign that the site was opened from the Home Screen', () => {
    const browser = { isAppleHomeScreenApp: false, hasStandaloneDisplay: false };
    expect(isOpenedFromHomeScreen(browser)).toBe(false);
    expect(isOpenedFromHomeScreen({ ...browser, isAppleHomeScreenApp: true })).toBe(true);
    expect(isOpenedFromHomeScreen({ ...browser, hasStandaloneDisplay: true })).toBe(true);
  });
});
