export interface DeviceDisplay {
  readonly userAgent: string;
  readonly maxTouchPoints: number;
  readonly isStandalone: boolean;
}

const APPLE_TOUCH_DEVICE = /iPad|iPhone|iPod/u;
const MAC_MARKER = 'Macintosh';
const TOUCH_POINTS_OF_A_MAC = 1;

function isAppleTouchDevice({ userAgent, maxTouchPoints }: DeviceDisplay): boolean {
  const isIpadAsMac = userAgent.includes(MAC_MARKER) && maxTouchPoints > TOUCH_POINTS_OF_A_MAC;
  return APPLE_TOUCH_DEVICE.test(userAgent) || isIpadAsMac;
}

// @FollowsBlueprint core-decision
export function isInstallMissing(display: DeviceDisplay): boolean {
  return isAppleTouchDevice(display) && !display.isStandalone;
}

export function isInvitationShown(display: DeviceDisplay, isDismissed: boolean): boolean {
  return isInstallMissing(display) && !isDismissed;
}

interface DisplayReading extends Omit<DeviceDisplay, 'isStandalone'> {
  readonly isHomeScreenApp: boolean;
  readonly hasStandaloneDisplay: boolean;
}

export function describeDeviceDisplay(reading: DisplayReading): DeviceDisplay {
  return {
    userAgent: reading.userAgent,
    maxTouchPoints: reading.maxTouchPoints,
    isStandalone: reading.isHomeScreenApp || reading.hasStandaloneDisplay,
  };
}
