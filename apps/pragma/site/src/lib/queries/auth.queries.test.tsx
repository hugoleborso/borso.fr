// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { authKeys, useLogin } from './auth.queries';
import { readSessionMember } from '../session-marker.adapter';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  flushMicrotasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';

function ProbeLogin({
  sink,
}: {
  sink: (mutate: ReturnType<typeof useLogin>['mutateAsync']) => void;
}): null {
  sink(useLogin().mutateAsync);
  return null;
}

// @FollowsBlueprint test-query-hook
describe('useLogin — session cache reconciliation', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => {
    stub?.restore();
    localStorage.clear();
    stub = null;
  });

  it('flips the cached session probe to authenticated on success', async () => {
    stub = stubFetch(async () => jsonResponse({ memberId: 'member-1' }));
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(authKeys.session(), { authenticated: false });

    const slot = createMutateSlot<ReturnType<typeof useLogin>['mutateAsync']>();
    const tree = mountWithClient(queryClient, <ProbeLogin sink={slot.sink} />);
    await flushMicrotasks();
    const send = slot.read();

    await send({ username: 'tester', password: 'correct-horse-battery' });
    await flushMicrotasks();

    expect(queryClient.getQueryData(authKeys.session())).toEqual({ authenticated: true });
    expect(readSessionMember()).toBe('member-1');
    tree.unmount();
  });
});
