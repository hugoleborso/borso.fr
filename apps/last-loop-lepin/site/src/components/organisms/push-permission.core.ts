import type { ShotgunPhase } from './shotgun-card.core';

export type PushPermission = 'unsupported' | 'needs-home-screen' | 'ask' | 'granted' | 'denied';

export type BrowserNotificationPermission = 'default' | 'granted' | 'denied';

export interface PushCapabilities {
  readonly hasPushManager: boolean;
  readonly hasServiceWorker: boolean;
  readonly hasNotification: boolean;
  readonly userAgent: string;
  readonly maxTouchPoints: number;
  readonly isStandalone: boolean;
  readonly notificationPermission: BrowserNotificationPermission;
}

export type PushBellState = 'off' | 'on' | 'pending' | 'blocked' | 'unsupported';

export type PushBellLabelKey =
  | 'push.bell.off-opening'
  | 'push.bell.off-registration'
  | 'push.bell.on-opening'
  | 'push.bell.on-registration'
  | 'push.bell.pending'
  | 'push.bell.blocked'
  | 'push.bell.unsupported';

export type PushBellLook = 'off' | 'on';

export interface PushBellFacts {
  readonly permission: PushPermission;
  readonly isSubscribed: boolean;
  readonly isPending: boolean;
}

const IOS_DEVICE_PATTERN = /iPad|iPhone|iPod/;
const MAC_MARKER = 'Macintosh';
const TOUCH_POINTS_OF_A_TABLET = 1;

const PERMISSION_BY_BROWSER_PERMISSION: Readonly<
  Record<BrowserNotificationPermission, PushPermission>
> = {
  default: 'ask',
  granted: 'granted',
  denied: 'denied',
};

const LABEL_KEY_BY_SCOPE_AND_STATE: Readonly<
  Record<PushBellScope, Readonly<Record<PushBellState, PushBellLabelKey>>>
> = {
  'shotgun-opening': {
    off: 'push.bell.off-opening',
    on: 'push.bell.on-opening',
    pending: 'push.bell.pending',
    blocked: 'push.bell.blocked',
    unsupported: 'push.bell.unsupported',
  },
  'my-registration': {
    off: 'push.bell.off-registration',
    on: 'push.bell.on-registration',
    pending: 'push.bell.pending',
    blocked: 'push.bell.blocked',
    unsupported: 'push.bell.unsupported',
  },
};

function isAppleTouchDevice(capabilities: PushCapabilities): boolean {
  const isIpadAsMac =
    capabilities.userAgent.includes(MAC_MARKER) &&
    capabilities.maxTouchPoints > TOUCH_POINTS_OF_A_TABLET;
  return IOS_DEVICE_PATTERN.test(capabilities.userAgent) || isIpadAsMac;
}

function canReceivePush(capabilities: PushCapabilities): boolean {
  return (
    capabilities.hasPushManager && capabilities.hasServiceWorker && capabilities.hasNotification
  );
}

// @FollowsBlueprint core-decision
export function selectPushPermission(capabilities: PushCapabilities): PushPermission {
  const isOutsideTheHomeScreen = isAppleTouchDevice(capabilities) && !capabilities.isStandalone;
  if (isOutsideTheHomeScreen) return 'needs-home-screen';
  if (!canReceivePush(capabilities)) return 'unsupported';
  return PERMISSION_BY_BROWSER_PERMISSION[capabilities.notificationPermission];
}

export function selectPushBellState(facts: PushBellFacts): PushBellState {
  if (facts.isPending) return 'pending';
  if (facts.permission === 'unsupported') return 'unsupported';
  if (facts.permission === 'denied') return 'blocked';
  return facts.isSubscribed ? 'on' : 'off';
}

export function selectPushBellLabelKey(
  scope: PushBellScope,
  state: PushBellState,
): PushBellLabelKey {
  return LABEL_KEY_BY_SCOPE_AND_STATE[scope][state];
}

export function selectPushBellLook(state: PushBellState): PushBellLook {
  return state === 'on' ? 'on' : 'off';
}

export function isPushBellPressable(state: PushBellState): boolean {
  return state === 'off' || state === 'on';
}

export function shouldExplainHomeScreen(permission: PushPermission): boolean {
  return permission === 'needs-home-screen';
}

export type PushLocale = 'fr' | 'en';

const ENGLISH_LANGUAGE_PREFIX = 'en';

export function selectPushLocale(language: string): PushLocale {
  return language.toLowerCase().startsWith(ENGLISH_LANGUAGE_PREFIX) ? 'en' : 'fr';
}

export type PushBellScope = 'shotgun-opening' | 'my-registration';

export interface DeviceSubscriptionView {
  readonly wantsShotgunOpening: boolean;
}

export type PushBellAction =
  | { readonly kind: 'save'; readonly wantsShotgunOpening: boolean | null }
  | { readonly kind: 'remove' };

export function isPushBellOn(
  scope: PushBellScope,
  subscription: DeviceSubscriptionView | null,
): boolean {
  if (subscription === null) return false;
  return scope === 'my-registration' || subscription.wantsShotgunOpening;
}

export function selectPushBellAction(scope: PushBellScope, isOn: boolean): PushBellAction {
  if (scope === 'shotgun-opening') return { kind: 'save', wantsShotgunOpening: !isOn };
  return isOn ? { kind: 'remove' } : { kind: 'save', wantsShotgunOpening: null };
}

export function selectPushBellScope(phase: ShotgunPhase): PushBellScope {
  return phase === 'open' ? 'my-registration' : 'shotgun-opening';
}

export interface PushBellFactsRead {
  readonly scope: PushBellScope;
  readonly capabilities: PushCapabilities;
  readonly subscription: DeviceSubscriptionView | null;
  readonly isPending: boolean;
  readonly hasFailed: boolean;
  readonly isLatestAction: boolean;
}

export interface PushBellView {
  readonly state: PushBellState;
  readonly isOn: boolean;
  readonly isPressable: boolean;
  readonly isHomeScreenStepMissing: boolean;
  readonly action: PushBellAction;
  readonly isFailureShown: boolean;
}

// @FollowsBlueprint core-view-projection
export function describePushBell(facts: PushBellFactsRead): PushBellView {
  const permission = selectPushPermission(facts.capabilities);
  const isOn = isPushBellOn(facts.scope, facts.subscription);
  const state = selectPushBellState({
    permission,
    isSubscribed: isOn,
    isPending: facts.isPending,
  });
  return {
    state,
    isOn,
    isPressable: isPushBellPressable(state),
    isHomeScreenStepMissing: shouldExplainHomeScreen(permission),
    action: selectPushBellAction(facts.scope, isOn),
    isFailureShown: facts.hasFailed && facts.isLatestAction,
  };
}

export function isOpenedFromHomeScreen(display: {
  readonly isAppleHomeScreenApp: boolean;
  readonly hasStandaloneDisplay: boolean;
}): boolean {
  return display.isAppleHomeScreenApp || display.hasStandaloneDisplay;
}
