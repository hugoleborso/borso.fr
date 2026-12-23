import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  findDeviceSubscription,
  type PushEnvironment,
  readPushCapabilities,
  readPushEnvironment,
  subscribeDevice,
  unsubscribeDevice,
} from './push-subscription.adapter';

const PUBLIC_KEY = 'BPublicKey';
const DEVICE = {
  endpoint: 'https://web.push.apple.com/device-1',
  keys: { p256dh: 'p256dh-key', auth: 'auth-secret' },
};

function readPublicKey(): Promise<string> {
  return Promise.resolve(PUBLIC_KEY);
}

function buildBrowser(answer: 'default' | 'granted' | 'denied', isSubscribed: boolean) {
  const unsubscribe = vi.fn(() => Promise.resolve(true));
  const subscription = { toJSON: () => ({ ...DEVICE, expirationTime: null }), unsubscribe };
  const register = vi.fn(() => Promise.resolve(undefined));
  const subscribe = vi.fn(() => Promise.resolve(subscription));
  const registration = {
    pushManager: {
      getSubscription: () => Promise.resolve(isSubscribed ? subscription : null),
      subscribe,
    },
  };
  const environment = {
    hasPushManager: true,
    notification: { permission: 'default', requestPermission: () => Promise.resolve(answer) },
    serviceWorker: {
      register,
      ready: () => Promise.resolve(registration),
      findRegistration: () => Promise.resolve(registration),
    },
  } as const satisfies PushEnvironment;
  return { environment, register, subscribe, unsubscribe };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-node-adapter
describe('subscribeDevice', () => {
  it('registers the worker and subscribes with the public key once the member allows it', async () => {
    const { environment, register, subscribe } = buildBrowser('granted', false);
    expect(await subscribeDevice(readPublicKey, environment)).toEqual(DEVICE);
    expect(register).toHaveBeenCalledWith('/sw.js');
    expect(subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: PUBLIC_KEY,
    });
  });

  it('keeps the subscription the worker already holds', async () => {
    const { environment, subscribe } = buildBrowser('granted', true);
    expect(await subscribeDevice(readPublicKey, environment)).toEqual(DEVICE);
    expect(subscribe).not.toHaveBeenCalled();
  });

  it.each(['denied', 'default'] as const)(
    'subscribes nothing when the member answers %s',
    async (answer) => {
      const { environment, register } = buildBrowser(answer, false);
      expect(await subscribeDevice(readPublicKey, environment)).toBeNull();
      expect(register).not.toHaveBeenCalled();
    },
  );

  it('subscribes nothing on a browser with no notification or no worker', async () => {
    const { environment } = buildBrowser('granted', false);
    expect(await subscribeDevice(readPublicKey, { ...environment, notification: null })).toBeNull();
    expect(
      await subscribeDevice(readPublicKey, { ...environment, serviceWorker: null }),
    ).toBeNull();
  });
});

describe('findDeviceSubscription', () => {
  it('reads the subscription this device holds', async () => {
    expect(await findDeviceSubscription(buildBrowser('granted', true).environment)).toEqual(DEVICE);
  });

  it('finds none on a device that never subscribed', async () => {
    const { environment } = buildBrowser('granted', false);
    const { serviceWorker } = environment;
    expect(await findDeviceSubscription(environment)).toBeNull();
    expect(
      await findDeviceSubscription({
        ...environment,
        serviceWorker: { ...serviceWorker, findRegistration: () => Promise.resolve(undefined) },
      }),
    ).toBeNull();
  });

  it('finds none on a browser with no push', async () => {
    const { environment } = buildBrowser('granted', true);
    expect(await findDeviceSubscription({ ...environment, hasPushManager: false })).toBeNull();
    expect(await findDeviceSubscription({ ...environment, serviceWorker: null })).toBeNull();
  });
});

describe('unsubscribeDevice', () => {
  it('ends the subscription of this device', async () => {
    const { environment, unsubscribe } = buildBrowser('granted', true);
    await unsubscribeDevice(environment);
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it('does nothing when there is none', async () => {
    const { environment, unsubscribe } = buildBrowser('granted', false);
    await unsubscribeDevice(environment);
    expect(unsubscribe).not.toHaveBeenCalled();
  });
});

describe('readPushCapabilities', () => {
  it('needs the push manager, the notifications and the worker together', () => {
    const { environment } = buildBrowser('granted', false);
    expect(readPushCapabilities(environment)).toMatchObject({
      canReceivePush: true,
      notificationPermission: 'default',
      display: { isStandalone: false },
    });
    for (const lacking of [
      { ...environment, hasPushManager: false },
      { ...environment, serviceWorker: null },
      { ...environment, notification: null },
    ]) {
      expect(readPushCapabilities(lacking).canReceivePush).toBe(false);
    }
    const silent = readPushCapabilities({ ...environment, notification: null });
    expect(silent.notificationPermission).toBe('default');
  });
});

describe('readPushEnvironment', () => {
  it('reads a browser without push as having none of it', async () => {
    vi.stubGlobal('Notification', undefined);
    vi.stubGlobal('PushManager', undefined);
    expect(readPushEnvironment()).toEqual({
      hasPushManager: false,
      notification: null,
      serviceWorker: null,
    });
    expect(readPushCapabilities().canReceivePush).toBe(false);
    expect(await findDeviceSubscription()).toBeNull();
    expect(await subscribeDevice(readPublicKey)).toBeNull();
    await expect(unsubscribeDevice()).resolves.toBeUndefined();
  });

  it('hands over the notifications and the worker of the browser', async () => {
    const register = vi.fn(() => Promise.resolve('registered'));
    vi.stubGlobal('Notification', {
      permission: 'granted',
      requestPermission: () => Promise.resolve('granted'),
    });
    vi.stubGlobal('PushManager', {});
    vi.stubGlobal('navigator', {
      serviceWorker: {
        register,
        ready: Promise.resolve('ready'),
        getRegistration: () => Promise.resolve('found'),
      },
    });
    const { hasPushManager, notification, serviceWorker } = readPushEnvironment();
    expect(hasPushManager).toBe(true);
    expect(notification?.permission).toBe('granted');
    expect(await notification?.requestPermission()).toBe('granted');
    expect(await serviceWorker?.register('/sw.js')).toBe('registered');
    expect(register).toHaveBeenCalledWith('/sw.js');
    expect(await serviceWorker?.ready()).toBe('ready');
    expect(await serviceWorker?.findRegistration()).toBe('found');
  });
});
