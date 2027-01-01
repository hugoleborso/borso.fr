/** @DependsOnExternal browser-display-mode */

import { z } from 'zod';
import {
  describeDeviceDisplay,
  type DeviceDisplay,
} from '../components/organisms/install-invitation.core';

const STANDALONE_DISPLAY_QUERY = '(display-mode: standalone)';
const homeScreenNavigatorSchema = z.object({ standalone: z.literal(true) });

type DisplayWindow = Partial<Pick<Window, 'matchMedia'>>;
type DisplayNavigator = Pick<Navigator, 'userAgent' | 'maxTouchPoints'>;

// @FollowsBlueprint injected-browser-api
export function readDeviceDisplay(
  browserWindow: DisplayWindow = window,
  browserNavigator: DisplayNavigator = navigator,
): DeviceDisplay {
  return describeDeviceDisplay({
    userAgent: browserNavigator.userAgent,
    maxTouchPoints: browserNavigator.maxTouchPoints,
    isHomeScreenApp: homeScreenNavigatorSchema.safeParse(browserNavigator).success,
    hasStandaloneDisplay: browserWindow.matchMedia?.(STANDALONE_DISPLAY_QUERY).matches ?? false,
  });
}
