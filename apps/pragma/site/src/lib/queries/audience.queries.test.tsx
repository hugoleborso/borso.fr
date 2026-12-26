// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { audienceKeys, useCastVote, useConcertVoteState } from './audience.queries';
import type { ConcertStateCache } from './audience.utils';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  deferred,
  flushMicrotasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';

type CastVote = ReturnType<typeof useCastVote>['mutate'];

const CONCERT_ID = 'concert-1';
const BALLOT = { sessionId: CONCERT_ID, roundId: 'round-1', ballotToken: 'ballot' };

function buildState(): ConcertStateCache {
  const pool = ['first', 'second'].map((songId) => ({
    songId,
    title: songId,
    artist: 'A band',
    status: 'concert_ready' as const,
    voteCount: 0,
    isSuggestion: false,
  }));
  return { state: { round: null, pool, ownVotes: [], ballotCount: 1, capacity: null } };
}

function ProbeVote({ sink }: { readonly sink: (vote: CastVote) => void }): null {
  sink(useCastVote().mutate);
  return null;
}

// @FollowsBlueprint test-query-hook
describe('two votes sent one after the other', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => stub?.restore());

  it('takes back the refused one alone, and leaves the later one on the screen', async () => {
    const queryClient = createIsolatedQueryClient();
    const stateKey = audienceKeys.state(CONCERT_ID);
    queryClient.setQueryData(stateKey, buildState());
    const answers = [deferred<Response>(), deferred<Response>()];
    const [refusal, acceptance] = answers;
    const waiting = [...answers];
    stub = stubFetch(async () => await (waiting.shift()?.promise ?? jsonResponse({})));
    const slot = createMutateSlot<CastVote>();
    const tree = mountWithClient(queryClient, <ProbeVote sink={slot.sink} />);
    const readVotes = () => queryClient.getQueryData<ConcertStateCache>(stateKey)?.state.ownVotes;

    slot.read()({ ...BALLOT, songId: 'first' });
    slot.read()({ ...BALLOT, songId: 'second' });
    await flushMicrotasks();
    expect(readVotes()).toEqual(['first', 'second']);

    refusal?.resolve(jsonResponse({ error: 'round-closed' }, 409));
    await vi.waitFor(() => expect(readVotes()).toEqual(['second']));
    acceptance?.resolve(jsonResponse({ roundId: 'round-1', songId: 'second' }, 201));
    await flushMicrotasks();
    expect(readVotes()).toEqual(['second']);
    tree.unmount();
  });
});

function ProbeRound(): string {
  return useConcertVoteState(CONCERT_ID, 'ballot').data?.state.round?.id ?? 'no round';
}

describe('the state of the vote on a phone that opens the page again', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => stub?.restore());

  it('shows the round open now over the kept answer of a settled one', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 300_000 } } });
    queryClient.setQueryData(audienceKeys.state(CONCERT_ID), buildState());
    const round = { id: 'round-2', openedAt: '', closesAt: '', settledAt: null };
    const answer = { state: { ...buildState().state, round } };
    stub = stubFetch(async () => jsonResponse(answer));
    const tree = mountWithClient(queryClient, <ProbeRound />);
    expect(tree.container.textContent).toBe('no round');
    await vi.waitFor(() => expect(tree.container.textContent).toBe('round-2'));
    tree.unmount();
  });
});
