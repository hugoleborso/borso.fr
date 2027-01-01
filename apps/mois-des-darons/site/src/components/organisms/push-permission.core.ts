import { type DeviceDisplay, isInstallMissing } from './install-invitation.core';

export type BrowserNotificationPermission = 'default' | 'granted' | 'denied';

export interface PushCapabilities {
  readonly display: DeviceDisplay;
  readonly canReceivePush: boolean;
  readonly notificationPermission: BrowserNotificationPermission;
}

export type AlertsState = 'needs-install' | 'unsupported' | 'blocked' | 'on' | 'off';

// @FollowsBlueprint core-decision
export function selectAlertsState(
  { display, canReceivePush, notificationPermission }: PushCapabilities,
  isSubscribed: boolean,
): AlertsState {
  if (isInstallMissing(display)) return 'needs-install';
  if (!canReceivePush) return 'unsupported';
  if (notificationPermission === 'denied') return 'blocked';
  return isSubscribed ? 'on' : 'off';
}

export function isAlertsSwitchLocked(state: AlertsState): boolean {
  return state === 'unsupported' || state === 'blocked';
}

const NOTE_KEY_BY_STATE = {
  'needs-install': null,
  unsupported: 'alerts.unsupported',
  blocked: 'alerts.blocked',
  on: null,
  off: null,
} as const satisfies Readonly<Record<AlertsState, string | null>>;

export function selectAlertsNoteKey(state: AlertsState): (typeof NOTE_KEY_BY_STATE)[AlertsState] {
  return NOTE_KEY_BY_STATE[state];
}

export interface AlertsToggleFacts {
  readonly capabilities: PushCapabilities;
  readonly isSubscribed: boolean | undefined;
  readonly isSwitching: boolean;
}

export interface AlertsToggleView {
  readonly noteKey: ReturnType<typeof selectAlertsNoteKey>;
  readonly isOn: boolean;
  readonly isDisabled: boolean;
  readonly isInstallNeeded: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeAlertsToggle(facts: AlertsToggleFacts): AlertsToggleView {
  const { capabilities, isSubscribed, isSwitching } = facts;
  const state = selectAlertsState(capabilities, isSubscribed ?? false);
  const isUnread = state === 'off' && isSubscribed === undefined;
  return {
    noteKey: selectAlertsNoteKey(state),
    isOn: state === 'on',
    isDisabled: isAlertsSwitchLocked(state) || isSwitching || isUnread,
    isInstallNeeded: state === 'needs-install',
  };
}
