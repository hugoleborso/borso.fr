/** @DependsOnExternal browser-push-manager */

import { z } from 'zod';
import type {
  BrowserNotificationPermission,
  PushCapabilities,
} from '../components/organisms/push-permission.core';
import { readDeviceDisplay } from './display-mode.adapter';

interface BrowserPushSubscription {
  readonly toJSON: () => unknown;
  readonly unsubscribe: () => Promise<boolean>;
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
  readonly hasPushManager: boolean;
  readonly notification: {
    readonly permission: BrowserNotificationPermission;
    readonly requestPermission: () => Promise<BrowserNotificationPermission>;
  } | null;
  readonly serviceWorker: {
    readonly register: (url: string) => Promise<unknown>;
    readonly ready: () => Promise<PushRegistration>;
    readonly findRegistration: () => Promise<PushRegistration | undefined>;
  } | null;
}

const deviceSubscriptionSchema = z.object({
  endpoint: z.string().min(1),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
});

export type DeviceSubscription = z.infer<typeof deviceSubscriptionSchema>;

export const SERVICE_WORKER_ADDRESS = '/sw.js';

function readNotification(): PushEnvironment['notification'] {
  if (typeof Notification === 'undefined') return null;
  return {
    permission: Notification.permission,
    requestPermission: async () => await Notification.requestPermission(),
  };
}

function readServiceWorker(): PushEnvironment['serviceWorker'] {
  if (!('serviceWorker' in navigator)) return null;
  return {
    register: async (address) => await navigator.serviceWorker.register(address),
    ready: async () => await navigator.serviceWorker.ready,
    findRegistration: async () => await navigator.serviceWorker.getRegistration(),
  };
}

// @FollowsBlueprint injected-browser-api
export function readPushEnvironment(): PushEnvironment {
  return {
    hasPushManager: typeof PushManager !== 'undefined',
    notification: readNotification(),
    serviceWorker: readServiceWorker(),
  };
}

export function readPushCapabilities(
  environment: PushEnvironment = readPushEnvironment(),
): PushCapabilities {
  return {
    display: readDeviceDisplay(),
    canReceivePush:
      environment.hasPushManager &&
      environment.serviceWorker !== null &&
      environment.notification !== null,
    notificationPermission: environment.notification?.permission ?? 'default',
  };
}

async function findSubscription(
  environment: PushEnvironment,
): Promise<BrowserPushSubscription | null> {
  if (!environment.hasPushManager) return null;
  const registration = await environment.serviceWorker?.findRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function findDeviceSubscription(
  environment: PushEnvironment = readPushEnvironment(),
): Promise<DeviceSubscription | null> {
  const subscription = await findSubscription(environment);
  return subscription === null ? null : deviceSubscriptionSchema.parse(subscription.toJSON());
}

export async function subscribeDevice(
  readPublicKey: () => Promise<string>,
  environment: PushEnvironment = readPushEnvironment(),
): Promise<DeviceSubscription | null> {
  const { notification, serviceWorker } = environment;
  if (notification === null || serviceWorker === null) return null;
  const permission = await notification.requestPermission();
  if (permission !== 'granted') return null;
  await serviceWorker.register(SERVICE_WORKER_ADDRESS);
  const { pushManager } = await serviceWorker.ready();
  const subscription =
    (await pushManager.getSubscription()) ??
    (await pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: await readPublicKey(),
    }));
  return deviceSubscriptionSchema.parse(subscription.toJSON());
}

export async function unsubscribeDevice(
  environment: PushEnvironment = readPushEnvironment(),
): Promise<void> {
  const subscription = await findSubscription(environment);
  await subscription?.unsubscribe();
}
