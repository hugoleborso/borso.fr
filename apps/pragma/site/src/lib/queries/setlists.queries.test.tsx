import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';
import {
  type SetlistSummary,
  setlistKeys,
  useLinkSetlistToSession,
  useUnlinkSetlistFromSession,
} from './setlists.queries';

const SETLIST: SetlistSummary = {
  id: 'set',
  name: 'Set',
  status: 'locked',
  songCount: 0,
  songIds: [],
  sessionIds: ['gig'],
};

type Change = ReturnType<typeof useUnlinkSetlistFromSession>['mutateAsync'];
type Link = ReturnType<typeof useLinkSetlistToSession>['mutateAsync'];

function ProbeLinks({
  sinkLink,
  sinkUnlink,
}: {
  readonly sinkLink: (mutate: Link) => void;
  readonly sinkUnlink: (mutate: Change) => void;
}): null {
  sinkLink(useLinkSetlistToSession().mutateAsync);
  sinkUnlink(useUnlinkSetlistFromSession().mutateAsync);
  return null;
}

// @FollowsBlueprint test-query-hook
describe('setlist and session link — two refusals in a row', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => stub?.restore());

  it('stays attached when a detach then an attach are both refused', async () => {
    const queryClient = createIsolatedQueryClient();
    const cached = { setlists: [SETLIST] };
    queryClient.setQueryData(setlistKeys.list(), cached);
    queryClient.setQueryData(setlistKeys.bySessionId('gig'), cached);
    stub = stubFetch(async () => jsonResponse({ error: 'refused' }, 500));
    const link = createMutateSlot<Link>();
    const unlink = createMutateSlot<Change>();
    const tree = mountWithClient(
      queryClient,
      <ProbeLinks sinkLink={link.sink} sinkUnlink={unlink.sink} />,
    );

    unlink
      .read()({ setlistId: 'set', sessionId: 'gig' })
      .catch(() => undefined);
    link
      .read()({ setlist: SETLIST, sessionId: 'gig' })
      .catch(() => undefined);
    await vi.waitFor(() => expect(queryClient.isMutating()).toBe(0));

    expect(queryClient.getQueryData(setlistKeys.list())).toEqual(cached);
    expect(queryClient.getQueryData(setlistKeys.bySessionId('gig'))).toEqual(cached);
    tree.unmount();
  });
});
