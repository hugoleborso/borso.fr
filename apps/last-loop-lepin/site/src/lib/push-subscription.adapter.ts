/**
 * @DependsOnExternal browser-push-manager
 */

import { z } from 'zod';
import {
  type BrowserNotificationPermission,
  isOpenedFromHomeScreen,
  type PushCapabilities,
} from '../components/organisms/push-permission.core';

interface BrowserPushSubscription {
  readonly toJSON: () => unknown;
}

interface PushRegistration {
  readonly pushManager: {
    readonly getSubscription: () => Promise<BrowserPushSubscription | null>;
    readonly subscribe: (options: {
      readonly userVisibleOnly: boolean;
      readonly applicationServerKey: string;
    }) => Promise<BrowserPushSubscription>;
  };
}

export interface PushEnvironment {
  readonly userAgent: string;
  readonly maxTouchPoints: number;
  readonly isStandalone: boolean;
  readonly hasPushManager: boolean;
  readonly notification: {
    readonly permission: BrowserNotificationPermission;
    readonly requestPermission: () => Promise<BrowserNotificationPermission>;
  } | null;
  readonly serviceWorker: {
    readonly register: (url: string) => Promise<unknown>;
    readonly ready: () => Promise<PushRegistration>;
  } | null;
}

const savedSubscriptionSchema = z.object({
  endpoint: z.string().min(1),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
});

export type SavedPushSubscription = z.infer<typeof savedSubscriptionSchema>;

const SERVICE_WORKER_URL = '/sw.js';
const STANDALONE_DISPLAY_QUERY = '(display-mode: standalone)';
const homeScreenNavigatorSchema = z.object({ standalone: z.literal(true) });

export class PushUnavailableError extends Error {
  override readonly name = 'PushUnavailableError';
}

function isOpenedFromTheHomeScreen(): boolean {
  const hasStandaloneDisplay =
    typeof window.matchMedia === 'function' && window.matchMedia(STANDALONE_DISPLAY_QUERY).matches;
  return isOpenedFromHomeScreen({
    isAppleHomeScreenApp: homeScreenNavigatorSchema.safeParse(navigator).success,
    hasStandaloneDisplay,
  });
}

function readNotification(): PushEnvironment['notification'] {
  if (typeof Notification === 'undefined') return null;
  return {
    permission: Notification.permission,
    requestPermission: async () => Notification.requestPermission(),
  };
}

function readServiceWorker(): PushEnvironment['serviceWorker'] {
  if (!('serviceWorker' in navigator)) return null;
  return {
    register: async (url) => navigator.serviceWorker.register(url),
    ready: async () => navigator.serviceWorker.ready,
  };
}

// @FollowsBlueprint injected-browser-api
export function readBrowserPushEnvironment(): PushEnvironment {
  return {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    isStandalone: isOpenedFromTheHomeScreen(),
    hasPushManager: typeof PushManager !== 'undefined',
    notification: readNotification(),
    serviceWorker: readServiceWorker(),
  };
}

export function readPushCapabilities(
  environment: PushEnvironment = readBrowserPushEnvironment(),
): PushCapabilities {
  return {
    hasPushManager: environment.hasPushManager,
    hasServiceWorker: environment.serviceWorker !== null,
    hasNotification: environment.notification !== null,
    userAgent: environment.userAgent,
    maxTouchPoints: environment.maxTouchPoints,
    isStandalone: environment.isStandalone,
    notificationPermission: environment.notification?.permission ?? 'default',
  };
}

export async function subscribeBrowserToPush(
  readPublicKey: () => Promise<string>,
  environment: PushEnvironment = readBrowserPushEnvironment(),
): Promise<SavedPushSubscription> {
  const { notification, serviceWorker } = environment;
  if (notification === null || serviceWorker === null || !environment.hasPushManager) {
    throw new PushUnavailableError('unsupported');
  }
  const permission = await notification.requestPermission();
  if (permission !== 'granted') throw new PushUnavailableError(permission);
  await serviceWorker.register(SERVICE_WORKER_URL);
  const registration = await serviceWorker.ready();
  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: await readPublicKey(),
    }));
  return savedSubscriptionSchema.parse(subscription.toJSON());
}
