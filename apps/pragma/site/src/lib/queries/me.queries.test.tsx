// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { meKeys, useRenamePasskey } from './me.queries';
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
