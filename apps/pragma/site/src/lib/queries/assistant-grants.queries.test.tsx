// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDecideConsent } from './assistant-grants.queries';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  flushMicrotasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';

const leavePageFor = vi.fn<(address: string) => void>();

vi.mock('../page-location.adapter', () => ({
  leavePageFor: (address: string) => leavePageFor(address),
}));

type DecideDispatch = ReturnType<typeof useDecideConsent>['mutateAsync'];

function ProbeDecide({ sink }: { sink: (dispatch: DecideDispatch) => void }): null {
  sink(useDecideConsent().mutateAsync);
  return null;
}

const OAUTH_QUERY = 'client_id=client-1&state=opaque-state&exp=1&sig=signature';

const installedStubs: ReturnType<typeof stubFetch>[] = [];

function installFetch(handler: Parameters<typeof stubFetch>[0]): ReturnType<typeof stubFetch> {
  const installed = stubFetch(handler);
  installedStubs.push(installed);
  return installed;
}

afterEach(() => {
  for (const installed of installedStubs.splice(0)) installed.restore();
  leavePageFor.mockClear();
});

// @FollowsBlueprint test-query-hook
describe('useDecideConsent', () => {
  it('posts the signed authorization query untouched with the decision, then leaves for the redirect', async () => {
    const queryClient = createIsolatedQueryClient();
    const redirectTo = 'http://127.0.0.1:4000/callback?code=abc&state=opaque-state';
    const stub = installFetch(async () => jsonResponse({ redirectTo }));
    const slot = createMutateSlot<DecideDispatch>();
    const tree = mountWithClient(queryClient, <ProbeDecide sink={slot.sink} />);

    await slot.read()({ oauthQuery: OAUTH_QUERY, decision: 'allow' });
    await flushMicrotasks();
    const sentBody: unknown = await stub.calls[0]?.json();
    expect(sentBody).toEqual({ oauthQuery: OAUTH_QUERY, decision: 'allow' });
    expect(leavePageFor).toHaveBeenCalledWith(redirectTo);
    tree.unmount();
  });

  it('stays on the page when the server refuses the request', async () => {
    const queryClient = createIsolatedQueryClient();
    installFetch(async () => jsonResponse({ error: 'invalid-authorization-request' }, 400));
    const slot = createMutateSlot<DecideDispatch>();
    const tree = mountWithClient(queryClient, <ProbeDecide sink={slot.sink} />);

    await expect(slot.read()({ oauthQuery: OAUTH_QUERY, decision: 'deny' })).rejects.toThrow();
    expect(leavePageFor).not.toHaveBeenCalled();
    tree.unmount();
  });
});
