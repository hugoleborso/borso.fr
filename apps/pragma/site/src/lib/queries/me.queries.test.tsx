// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api.client';
import { meKeys, usePasskeys, useRenamePasskey, useSignedInMember } from './me.queries';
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

const PHONE = { id: 'phone', label: 'Phone' };
const LAPTOP = { id: 'laptop', label: 'Laptop' };

function ProbeRename({ sink }: { readonly sink: (rename: Rename) => void }): null {
  sink(useRenamePasskey().mutate);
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
});

function ProbeReads(): null {
  useSignedInMember();
  usePasskeys();
  return null;
}

// @FollowsBlueprint test-query-hook
describe('reading the signed-in member', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => stub?.restore());

  async function readBothWith(status: number) {
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, status)));
    const queryClient = createIsolatedQueryClient();
    const tree = mountWithClient(queryClient, <ProbeReads />);
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    tree.unmount();
    return {
      profile: queryClient.getQueryState(meKeys.profile()),
      passkeys: queryClient.getQueryState(meKeys.passkeys()),
    };
  }

  it('is an error when the server fails, never an account without a member or a passkey', async () => {
    const { profile, passkeys } = await readBothWith(400);
    expect(profile?.data).toBeUndefined();
    expect(profile?.error).toBeInstanceOf(ApiError);
    expect(passkeys?.data).toBeUndefined();
    expect(passkeys?.error).toBeInstanceOf(ApiError);
  });

  it('is no member when the server knows none for this account', async () => {
    const { profile } = await readBothWith(404);
    expect(profile?.status).toBe('success');
    expect(profile?.data).toBeNull();
  });
});
