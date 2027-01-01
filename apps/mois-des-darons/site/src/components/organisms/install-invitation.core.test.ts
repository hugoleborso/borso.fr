import { describe, expect, it } from 'vitest';
import {
  describeDeviceDisplay,
  isInstallMissing,
  isInvitationShown,
} from './install-invitation.core';

const IPHONE = {
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1',
  maxTouchPoints: 5,
  isStandalone: false,
};
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Safari/605.1.15';
const ANDROID =
  'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0 Mobile Safari/537.36';

// @FollowsBlueprint test-pure-unit
describe('isInstallMissing', () => {
  it('invites an iPhone in Safari, and no longer once the app is installed', () => {
    expect(isInstallMissing(IPHONE)).toBe(true);
    expect(isInstallMissing({ ...IPHONE, isStandalone: true })).toBe(false);
  });

  it('knows an iPad that calls itself a Mac by its touch screen', () => {
    expect(isInstallMissing({ ...IPHONE, userAgent: MAC })).toBe(true);
    expect(isInstallMissing({ ...IPHONE, userAgent: MAC, maxTouchPoints: 1 })).toBe(false);
  });

  it('leaves an Android phone alone, since alerts work in its browser', () => {
    expect(isInstallMissing({ ...IPHONE, userAgent: ANDROID })).toBe(false);
  });
});

describe('isInvitationShown', () => {
  it('invites a device that lacks the app until the invitation is closed', () => {
    expect(isInvitationShown(IPHONE, false)).toBe(true);
    expect(isInvitationShown(IPHONE, true)).toBe(false);
    expect(isInvitationShown({ ...IPHONE, isStandalone: true }, false)).toBe(false);
  });
});

describe('describeDeviceDisplay', () => {
  const { userAgent, maxTouchPoints } = IPHONE;

  it.each([
    [false, false, false],
    [true, false, true],
    [false, true, true],
  ])('reads the app from its home screen (%s) or from its window (%s)', (home, own, installed) => {
    expect(
      describeDeviceDisplay({
        userAgent,
        maxTouchPoints,
        isHomeScreenApp: home,
        hasStandaloneDisplay: own,
      }),
    ).toEqual({ ...IPHONE, isStandalone: installed });
  });
});
