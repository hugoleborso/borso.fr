/** @DependsOnExternal browser-vibration */

import { loadProfile } from './device-profile.store';

export const TURN_PULSE_MILLISECONDS = 200;

interface VibratingNavigator {
  readonly vibrate?: (pattern: number) => boolean;
}

// @FollowsBlueprint adapter-external-service
export function pulseForTurn(
  device: VibratingNavigator = navigator,
  isVibrating: boolean = loadProfile().isVibrating,
): void {
  if (!isVibrating || device.vibrate === undefined) return;
  device.vibrate(TURN_PULSE_MILLISECONDS);
}
