// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api.client';
import { meKeys, usePasskeys, useRemovePasskey, useRenamePasskey } from './me.queries';
import { signedInMemberQueryOptions } from './signed-in-member.queries';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  deferred,
  flushMicrotasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';

type Rename = ReturnType<typeof useRenamePasskey>['mutate'];
type Remove = ReturnType<typeof useRemovePasskey>['mutate'];

const PHONE = { id: 'phone', label: 'Phone' };
const LAPTOP = { id: 'laptop', label: 'Laptop' };

function ProbeRename({ sink }: { readonly sink: (rename: Rename) => void }): null {
  sink(useRenamePasskey().mutate);
  return null;
}

function ProbeRemove({ sink }: { readonly sink: (remove: Remove) => void }): null {
  sink(useRemovePasskey().mutate);
  return null;
}

// @FollowsBlueprint test-query-hook
describe('useRenamePasskey', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => stub?.restore());

  it('shows the new name before the server answers, and the old one back on a refusal', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(meKeys.passkeys(), [PHONE, LAPTOP]);
    const answer = deferred<Response>();
    stub = stubFetch(() => answer.promise);
    const slot = createMutateSlot<Rename>();
    const tree = mountWithClient(queryClient, <ProbeRename sink={slot.sink} />);

    slot.read()({ passkeyId: 'phone', label: 'Pocket' });
    await flushMicrotasks();
    expect(queryClient.getQueryData(meKeys.passkeys())).toEqual([
      { id: 'phone', label: 'Pocket' },
      LAPTOP,
    ]);

    answer.resolve(jsonResponse({ error: 'not-found' }, 404));
    await flushMicrotasks();
    expect(queryClient.getQueryData(meKeys.passkeys())).toEqual([PHONE, LAPTOP]);
    tree.unmount();
  });

  it('puts nothing back in memory when the session ended before the refusal', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(meKeys.passkeys(), [PHONE, LAPTOP]);
    const answer = deferred<Response>();
    stub = stubFetch(() => answer.promise);
    const slot = createMutateSlot<Rename>();
    const tree = mountWithClient(queryClient, <ProbeRename sink={slot.sink} />);

    slot.read()({ passkeyId: 'phone', label: 'Pocket' });
    await flushMicrotasks();
    queryClient.clear();
    answer.resolve(jsonResponse({ error: 'session-required' }, 401));
    await flushMicrotasks();
    expect(queryClient.getQueryData(meKeys.passkeys())).toBeUndefined();
    tree.unmount();
  });

  it('keeps a passkey removed off the list, though the change before it was refused', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(meKeys.passkeys(), [PHONE, LAPTOP]);
    const refusal = deferred<Response>();
    stub = stubFetch((request) =>
      request.method === 'PATCH' ? refusal.promise : Promise.resolve(jsonResponse({ ok: true })),
    );
    const renaming = createMutateSlot<Rename>();
    const removing = createMutateSlot<Remove>();
    const tree = mountWithClient(
      queryClient,
      <>
        <ProbeRename sink={renaming.sink} />
        <ProbeRemove sink={removing.sink} />
      </>,
    );

    renaming.read()({ passkeyId: 'phone', label: 'Pocket' });
    removing.read()({ passkeyId: 'laptop' });
    await flushMicrotasks();
    refusal.resolve(jsonResponse({ error: 'not-found' }, 404));
    await vi.waitFor(() => expect(queryClient.isMutating()).toBe(0));
    expect(queryClient.getQueryData(meKeys.passkeys())).toEqual([PHONE]);
    tree.unmount();
  });
});

function ProbeReads(): null {
  usePasskeys(true);
  return null;
}

// @FollowsBlueprint test-query-hook
describe('reading the passkeys', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => stub?.restore());

  it('is an error when the server fails, never an account without a passkey', async () => {
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 400)));
    const queryClient = createIsolatedQueryClient();
    const tree = mountWithClient(queryClient, <ProbeReads />);
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    tree.unmount();
    const passkeys = queryClient.getQueryState(meKeys.passkeys());
    expect(passkeys?.data).toBeUndefined();
    expect(passkeys?.error).toBeInstanceOf(ApiError);
  });
});

// @FollowsBlueprint test-query-hook
describe('asking who the signed-in member is', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => stub?.restore());

  it('is an error when the server fails, and no member when it knows none for this account', async () => {
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 400)));
    const queryClient = createIsolatedQueryClient();
    await expect(queryClient.query(signedInMemberQueryOptions())).rejects.toBeInstanceOf(ApiError);
    stub.restore();
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'unknown-member' }, 404)));
    await expect(queryClient.query(signedInMemberQueryOptions())).resolves.toBeNull();
  });
});
