// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { notificationKeys, useEnablePush, usePushSubscription } from './notifications.queries';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  flushMicrotasks,
  flushTasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';

const SAVED_SUBSCRIPTION = {
  endpoint: 'https://push.example/device',
  keys: { p256dh: 'p', auth: 'a' },
};

const subscribeToPush = vi.fn<(key: string) => Promise<typeof SAVED_SUBSCRIPTION>>(() =>
  Promise.resolve(SAVED_SUBSCRIPTION),
);
const readExistingPushSubscription = vi.fn(() => Promise.resolve(SAVED_SUBSCRIPTION));

vi.mock('../push-subscription.adapter', () => ({
  subscribeToPush: (key: string) => subscribeToPush(key),
  readExistingPushSubscription: () => readExistingPushSubscription(),
}));

interface ProbeProps<Mutate> {
  sink: (mutate: Mutate) => void;
}

function ProbeEnable({ sink }: ProbeProps<ReturnType<typeof useEnablePush>['mutateAsync']>): null {
  sink(useEnablePush().mutateAsync);
  return null;
}

function ProbeReads({ isSupported }: { isSupported: boolean }): null {
  usePushSubscription(isSupported);
  return null;
}

describe('notifications queries', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;

  afterEach(() => {
    stub?.restore();
    stub = null;
    subscribeToPush.mockClear();
    readExistingPushSubscription.mockClear();
  });

  it('reads the device subscription only where push exists', async () => {
    const queryClient = createIsolatedQueryClient();
    const tree = mountWithClient(queryClient, <ProbeReads isSupported={false} />);
    await flushTasks();
    await flushMicrotasks();
    expect(readExistingPushSubscription).not.toHaveBeenCalled();
    tree.unmount();

    const supported = createIsolatedQueryClient();
    const secondTree = mountWithClient(supported, <ProbeReads isSupported />);
    await flushMicrotasks();
    expect(supported.getQueryData(notificationKeys.subscription())).toEqual(SAVED_SUBSCRIPTION);
    secondTree.unmount();
  });

  it('subscribes this device with the server key and saves the subscription', async () => {
    stub = stubFetch((request) =>
      Promise.resolve(
        request.url.endsWith('/vapid-public-key')
          ? jsonResponse({ key: 'AQID' })
          : jsonResponse({ ok: true }, 201),
      ),
    );
    const queryClient = createIsolatedQueryClient();
    const slot = createMutateSlot<ReturnType<typeof useEnablePush>['mutateAsync']>();
    const tree = mountWithClient(queryClient, <ProbeEnable sink={slot.sink} />);

    await slot.read()();
    await flushMicrotasks();

    expect(subscribeToPush).toHaveBeenCalledWith('AQID');
    const saved = stub.calls[1];
    expect(saved?.method).toBe('POST');
    expect(saved?.url).toContain('/api/notifications/subscriptions');
    expect(await saved?.json()).toEqual(SAVED_SUBSCRIPTION);
    expect(queryClient.getQueryData(notificationKeys.subscription())).toEqual(SAVED_SUBSCRIPTION);
    tree.unmount();
  });

  it('stops before asking the browser when the key route fails', async () => {
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'internal' }, 500)));
    const queryClient = createIsolatedQueryClient();
    const slot = createMutateSlot<ReturnType<typeof useEnablePush>['mutateAsync']>();
    const tree = mountWithClient(queryClient, <ProbeEnable sink={slot.sink} />);

    await expect(slot.read()()).rejects.toMatchObject({ status: 500 });
    expect(subscribeToPush).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(notificationKeys.subscription())).toBeUndefined();
    tree.unmount();
  });

  it('reports a subscription the server refused to save', async () => {
    stub = stubFetch((request) =>
      Promise.resolve(
        request.url.endsWith('/vapid-public-key')
          ? jsonResponse({ key: 'AQID' })
          : jsonResponse({ error: 'bad' }, 400),
      ),
    );
    const queryClient = createIsolatedQueryClient();
    const slot = createMutateSlot<ReturnType<typeof useEnablePush>['mutateAsync']>();
    const tree = mountWithClient(queryClient, <ProbeEnable sink={slot.sink} />);

    await expect(slot.read()()).rejects.toMatchObject({ status: 400 });
    expect(queryClient.getQueryData(notificationKeys.subscription())).toBeUndefined();
    tree.unmount();
  });
});
