// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type PushEnvironment,
  PushUnavailableError,
  readBrowserPushEnvironment,
  readPushCapabilities,
  subscribeBrowserToPush,
} from './push-subscription.adapter';

const PUBLIC_KEY = 'BPublicKey';
const SUBSCRIPTION_JSON = {
  endpoint: 'https://web.push.apple.com/device-1',
  expirationTime: null,
  keys: { p256dh: 'p256dh-key', auth: 'auth-secret' },
};

async function readFixedPublicKey(): Promise<string> {
  return Promise.resolve(PUBLIC_KEY);
}

function buildEnvironment(
  granted: 'default' | 'granted' | 'denied',
  existing: unknown,
): {
  environment: PushEnvironment;
  register: ReturnType<typeof vi.fn>;
  subscribe: ReturnType<typeof vi.fn>;
} {
  const register = vi.fn(async () => Promise.resolve(undefined));
  const subscribe = vi.fn(async () => Promise.resolve({ toJSON: () => SUBSCRIPTION_JSON }));
  const environment: PushEnvironment = {
    userAgent: 'Android',
    maxTouchPoints: 5,
    isStandalone: false,
    hasPushManager: true,
    notification: {
      permission: 'default',
      requestPermission: async () => Promise.resolve(granted),
    },
    serviceWorker: {
      register,
      ready: async () =>
        Promise.resolve({
          pushManager: {
            getSubscription: async () =>
              Promise.resolve(existing === null ? null : { toJSON: () => existing }),
            subscribe,
          },
        }),
    },
  };
  return { environment, register, subscribe };
}

describe('push-subscription.adapter', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('registers the worker and subscribes with the public key once permission is granted', async () => {
    const { environment, register, subscribe } = buildEnvironment('granted', null);
    const readPublicKey = vi.fn(async () => Promise.resolve(PUBLIC_KEY));

    expect(await subscribeBrowserToPush(readPublicKey, environment)).toEqual({
      endpoint: SUBSCRIPTION_JSON.endpoint,
      keys: SUBSCRIPTION_JSON.keys,
    });
    expect(register).toHaveBeenCalledWith('/sw.js');
    expect(subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: PUBLIC_KEY,
    });
  });

  it('reuses the subscription the worker already holds', async () => {
    const { environment, subscribe } = buildEnvironment('granted', SUBSCRIPTION_JSON);
    const readPublicKey = vi.fn(async () => Promise.resolve(PUBLIC_KEY));

    expect((await subscribeBrowserToPush(readPublicKey, environment)).endpoint).toBe(
      SUBSCRIPTION_JSON.endpoint,
    );
    expect(subscribe).not.toHaveBeenCalled();
    expect(readPublicKey).not.toHaveBeenCalled();
  });

  it('refuses when the person declines, before fetching the key', async () => {
    const { environment, register } = buildEnvironment('denied', null);
    const readPublicKey = vi.fn(async () => Promise.resolve(PUBLIC_KEY));

    await expect(subscribeBrowserToPush(readPublicKey, environment)).rejects.toMatchObject({
      name: 'PushUnavailableError',
      message: 'denied',
    });
    expect(register).not.toHaveBeenCalled();
  });

  it('refuses on a browser missing any part of Web Push', async () => {
    const { environment } = buildEnvironment('granted', null);
    for (const lacking of [
      { ...environment, notification: null },
      { ...environment, serviceWorker: null },
      { ...environment, hasPushManager: false },
    ]) {
      const refusal = subscribeBrowserToPush(readFixedPublicKey, lacking);
      await expect(refusal).rejects.toBeInstanceOf(PushUnavailableError);
      await expect(refusal).rejects.toThrow('unsupported');
    }
  });

  it('turns the environment into the capabilities the bell decides on', () => {
    const { environment } = buildEnvironment('granted', null);
    expect(readPushCapabilities(environment)).toEqual({
      hasPushManager: true,
      hasServiceWorker: true,
      hasNotification: true,
      userAgent: 'Android',
      maxTouchPoints: 5,
      isStandalone: false,
      notificationPermission: 'default',
    });
    expect(
      readPushCapabilities({ ...environment, notification: null, serviceWorker: null }),
    ).toMatchObject({
      hasServiceWorker: false,
      hasNotification: false,
      notificationPermission: 'default',
    });
  });

  it('reads a browser without Web Push as having none of it', () => {
    vi.stubGlobal('Notification', undefined);
    vi.stubGlobal('PushManager', undefined);
    vi.stubGlobal('matchMedia', undefined);
    const environment = readBrowserPushEnvironment();
    expect(environment).toMatchObject({
      hasPushManager: false,
      notification: null,
      serviceWorker: null,
      isStandalone: false,
    });
  });

  it('reads a Home Screen app with Web Push from the browser globals', async () => {
    const requestPermission = vi.fn(async () => Promise.resolve('granted'));
    const register = vi.fn(async () => Promise.resolve(undefined));
    vi.stubGlobal('Notification', { permission: 'granted', requestPermission });
    vi.stubGlobal('PushManager', {});
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.stubGlobal('navigator', {
      userAgent: 'iPhone',
      maxTouchPoints: 5,
      serviceWorker: { register, ready: Promise.resolve('registration') },
    });

    const environment = readBrowserPushEnvironment();
    expect(environment).toMatchObject({
      userAgent: 'iPhone',
      isStandalone: true,
      hasPushManager: true,
      notification: { permission: 'granted' },
    });
    await environment.notification?.requestPermission();
    await environment.serviceWorker?.register('/sw.js');
    expect(await environment.serviceWorker?.ready()).toBe('registration');
    expect(requestPermission).toHaveBeenCalled();
    expect(register).toHaveBeenCalledWith('/sw.js');
  });

  it('reads an iPhone launched from the Home Screen by its navigator flag', () => {
    vi.stubGlobal('navigator', { userAgent: 'iPhone', maxTouchPoints: 5, standalone: true });
    expect(readBrowserPushEnvironment().isStandalone).toBe(true);
  });
});
