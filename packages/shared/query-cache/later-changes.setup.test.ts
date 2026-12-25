import {
  MutationCache,
  MutationObserver,
  notifyManager,
  QueryClient,
  QueryObserver,
} from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { keepLaterChanges } from './later-changes.setup';

const LIST_KEY = ['list'];
const OTHER_KEY = ['other'];
const FIRST_AND_SECOND = ['first', 'second'];

function createClient(): QueryClient {
  const client = new QueryClient({
    mutationCache: new MutationCache({
      onError: (_error, _variables, _result, mutation, context) =>
        keepLaterChanges(mutation, context.client),
    }),
  });
  client.setQueryData(LIST_KEY, FIRST_AND_SECOND);
  client.setQueryData(OTHER_KEY, 'untouched');
  return client;
}

function removeItem(client: QueryClient, item: string, send: () => Promise<unknown>) {
  const observer = new MutationObserver(client, {
    scope: { id: 'list-writes' },
    mutationFn: send,
    onMutate: () => {
      const previous = client.getQueryData<string[]>(LIST_KEY);
      client.setQueryData<string[]>(LIST_KEY, (old) => old?.filter((kept) => kept !== item));
      return { previous };
    },
    onError: (_error, _variables, result) => {
      client.setQueryData(LIST_KEY, result?.previous);
    },
  });
  return observer.mutate().catch(() => undefined);
}

function holdAnswer() {
  const answers = new EventTarget();
  const answer = new Promise((resolve, reject) => {
    answers.addEventListener('saved', resolve);
    answers.addEventListener('refused', reject);
  });
  return {
    send: async () => await answer,
    settle: (verdict: 'saved' | 'refused') => answers.dispatchEvent(new Event(verdict)),
  };
}

const refuse = async () => await Promise.reject(new Error('refused'));
const accept = async () => await Promise.resolve('saved');

function readList(client: QueryClient) {
  return client.getQueryState(LIST_KEY);
}

// @FollowsBlueprint test-query-hook
describe('keepLaterChanges', () => {
  it('restores the list when nothing was changed after the refused change', async () => {
    const client = createClient();

    await removeItem(client, 'first', refuse);

    expect(readList(client)?.data).toEqual(FIRST_AND_SECOND);
    expect(readList(client)?.isInvalidated).toBe(false);
  });

  it('restores the list when the later change was refused too', async () => {
    const client = createClient();
    const { send, settle } = holdAnswer();
    const first = removeItem(client, 'first', send);
    const observer = new MutationObserver(client, { mutationFn: refuse });
    await observer.mutate().catch(() => undefined);
    settle('refused');
    await first;

    expect(readList(client)?.data).toEqual(FIRST_AND_SECOND);
  });

  it('keeps the later change on screen until the list is read again', async () => {
    const client = createClient();
    const readServer = vi.fn(async () => ['first']);
    const observer = new QueryObserver(client, {
      queryKey: LIST_KEY,
      queryFn: readServer,
      staleTime: Number.POSITIVE_INFINITY,
    });
    const shown: unknown[] = [];
    const unsubscribe = observer.subscribe(
      notifyManager.batchCalls(() => shown.push(observer.getCurrentResult().data)),
    );
    const { send, settle } = holdAnswer();

    const first = removeItem(client, 'first', refuse);
    const second = removeItem(client, 'second', send);
    await first;

    expect(readList(client)?.data).toEqual([]);
    expect(readServer).not.toHaveBeenCalled();

    settle('saved');
    await second;
    await vi.waitFor(() => expect(readList(client)?.data).toEqual(['first']));

    expect(readServer).toHaveBeenCalledOnce();
    expect(shown).not.toContainEqual(FIRST_AND_SECOND);
    unsubscribe();
  });

  it('reads again only what the refusal rolled back', async () => {
    const client = createClient();

    await Promise.all([removeItem(client, 'first', refuse), removeItem(client, 'second', accept)]);
    await vi.waitFor(() => expect(readList(client)?.isInvalidated).toBe(true));

    expect(client.getQueryState(OTHER_KEY)?.isInvalidated).toBe(false);
  });

  it('reads again a value the later change had brought back to what it was', async () => {
    const client = createClient();
    const count = (step: number, send: () => Promise<unknown>) => {
      const previous = client.getQueryData<number>(OTHER_KEY);
      const observer = new MutationObserver(client, {
        scope: { id: 'list-writes' },
        mutationFn: send,
        onMutate: () => client.setQueryData<number>(OTHER_KEY, (old = 0) => old + step),
        onError: () => client.setQueryData(OTHER_KEY, previous),
      });
      return observer.mutate().catch(() => undefined);
    };
    client.setQueryData(OTHER_KEY, 2);

    await Promise.all([count(1, refuse), count(-1, accept)]);

    await vi.waitFor(() => expect(client.getQueryState(OTHER_KEY)?.isInvalidated).toBe(true));
  });

  it('reads again after a third change that cut the reading short', async () => {
    const client = createClient();
    client.setQueryData(LIST_KEY, ['first', 'second', 'third']);
    const { send: readServer, settle: answerRead } = holdAnswer();
    const reads = vi.fn(async () => ['first']);
    reads.mockImplementationOnce(async () => {
      await readServer();
      return ['first', 'third'];
    });
    const observer = new QueryObserver(client, {
      queryKey: LIST_KEY,
      queryFn: reads,
      staleTime: Number.POSITIVE_INFINITY,
    });
    const unsubscribe = observer.subscribe(() => undefined);
    await Promise.all([removeItem(client, 'first', refuse), removeItem(client, 'second', accept)]);
    await vi.waitFor(() => expect(reads).toHaveBeenCalledOnce());

    await client.cancelQueries({ queryKey: LIST_KEY });
    await removeItem(client, 'third', accept);
    answerRead('saved');

    await vi.waitFor(() => expect(readList(client)?.data).toEqual(['first']));
    unsubscribe();
  });
});
