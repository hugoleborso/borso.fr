import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from './service-worker.setup';

function stubServiceWorker(register: () => Promise<unknown>) {
  const registering = vi.fn(register);
  vi.stubGlobal('navigator', { serviceWorker: { register: registering } });
  return registering;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-pure-unit
describe('registerServiceWorker', () => {
  it('registers the worker of a built site, and none while it is developed', () => {
    const register = stubServiceWorker(async () => await Promise.resolve());

    registerServiceWorker(true);
    expect(register).not.toHaveBeenCalled();

    registerServiceWorker(false);
    expect(register).toHaveBeenCalledExactlyOnceWith('/sw.js');
  });

  it('leaves a browser that has no service worker alone', () => {
    vi.stubGlobal('navigator', {});
    expect(() => registerServiceWorker(false)).not.toThrow();
  });

  it('warns about a registration that failed, and does not throw', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failure = new Error('refused');
    stubServiceWorker(async () => await Promise.reject(failure));

    registerServiceWorker(false);

    await vi.waitFor(() => {
      expect(warn).toHaveBeenCalledWith('service worker registration failed', failure);
    });
  });
});
