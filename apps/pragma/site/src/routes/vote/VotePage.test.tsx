// @vitest-environment jsdom
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { onlineManager, type QueryClient } from '@tanstack/react-query';
import { act, waitFor } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { i18next } from '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  flushMicrotasks,
  flushTasks,
  jsonResponse,
  mountWithClient,
  type MountedTree,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { audienceKeys, useSuggestSong } from '../../lib/queries/audience.queries';
import { VotePage } from './VotePage';

const A_CONCERT = 'aaaaaaaa-1111-4111-8111-111111111111';
const RIFF_SONG_ID = 'bbbbbbbb-2222-4222-8222-222222222222';
const A_BALLOT = 'a'.repeat(48);
const A_STALE_BALLOT = 'b'.repeat(48);
const BALLOT_STORAGE_KEY = `pragma.ballot.${A_CONCERT}`;

const CLOSED_ROUND_STATE = {
  state: {
    round: null,
    pool: [],
    ownVotes: [],
    ballotCount: 0,
    capacity: 120,
  },
};

function openRoundState(ownVotes: readonly string[], voteCount = 2) {
  const openedAt = new Date(Date.now() - 5_000).toISOString();
  const closesAt = new Date(Date.now() + 25_000).toISOString();
  return {
    state: {
      round: {
        id: 'round-1',
        openedAt,
        closesAt,
        remainingSeconds: 25,
        isOpen: true,
        isSettled: false,
        winningSongId: null,
      },
      pool: [
        {
          songId: RIFF_SONG_ID,
          title: 'Riff',
          artist: 'The Band',
          status: 'concert_ready',
          voteCount,
          isSuggestion: false,
        },
      ],
      ownVotes,
      ballotCount: 1,
      capacity: 120,
    },
  };
}

const LONGEST_POLL_AND_RETRY_MS = 5_000;
const FLUSH_ATTEMPTS_MAX = 8;
const WRITES_OF_ONE_RETRIED_VOTE = 2;

function findButtonByText(container: HTMLElement, text: string): HTMLButtonElement | null {
  const buttons = [...container.querySelectorAll('button')];
  return buttons.find((button) => button.textContent.includes(text)) ?? null;
}

function readAlert(): string | null {
  return document.querySelector('[role=alert]')?.textContent ?? null;
}

async function flushUntil(hasSettled: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < FLUSH_ATTEMPTS_MAX; attempt += 1) {
    await flushMicrotasks();
    if (hasSettled()) return;
    await flushTasks();
    if (hasSettled()) return;
  }
  throw new Error('the page never reached the state this case waits for');
}

// @FollowsBlueprint test-component-render
describe('the public vote page', () => {
  let tree: MountedTree | null = null;
  let fetchStub: ReturnType<typeof stubFetch> | null = null;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    tree?.unmount();
    tree = null;
    fetchStub?.restore();
    fetchStub = null;
  });

  async function renderVotePage(
    handler: (request: Request) => Promise<Response>,
  ): Promise<QueryClient> {
    const client = createIsolatedQueryClient();
    fetchStub = stubFetch(handler);
    tree = mountWithClient(
      client,
      <MemoryRouter initialEntries={[`/vote/${A_CONCERT}`]}>
        <FailureNotice />
        <Routes>
          <Route path="/vote/:sessionId" element={<VotePage />} />
        </Routes>
      </MemoryRouter>,
    );
    await flushMicrotasks();
    return client;
  }

  function voteRow(): HTMLButtonElement | null {
    return findButtonByText(tree?.container ?? document.body, 'Riff');
  }

  it('mints one ballot on first contact and keeps it in local storage', async () => {
    await renderVotePage((request) => {
      if (request.url.includes('/ballot')) {
        return Promise.resolve(jsonResponse({ ballotToken: A_BALLOT }, 201));
      }
      return Promise.resolve(jsonResponse(CLOSED_ROUND_STATE));
    });
    await flushUntil(() => localStorage.getItem(`pragma.ballot.${A_CONCERT}`) !== null);
    expect(localStorage.getItem(`pragma.ballot.${A_CONCERT}`)).toBe(A_BALLOT);
    const mints = fetchStub?.calls.filter((call) => call.url.includes('/ballot')) ?? [];
    expect(mints).toHaveLength(1);
  });

  it('says no vote is running and offers a refresh control at rest', async () => {
    await renderVotePage((request) => {
      if (request.url.includes('/ballot')) {
        return Promise.resolve(jsonResponse({ ballotToken: A_BALLOT }, 201));
      }
      return Promise.resolve(jsonResponse(CLOSED_ROUND_STATE));
    });
    await flushUntil(() => tree?.container.textContent.includes('No vote is open') === true);
    expect(tree?.container.textContent).toContain('No vote is open at the moment');
    expect(findButtonByText(tree?.container ?? document.body, 'Refresh')).not.toBe(null);
  });

  it('keeps its header fixed and asks for another song from a sheet, not below the list', async () => {
    await renderVotePage((request) => {
      if (request.url.includes('/ballot')) {
        return Promise.resolve(jsonResponse({ ballotToken: A_BALLOT }, 201));
      }
      return Promise.resolve(jsonResponse(CLOSED_ROUND_STATE));
    });
    const container = tree?.container ?? document.body;
    const header = container.querySelector<HTMLElement>('[data-page-header]');
    expect(header?.classList.contains('sticky')).toBe(true);
    expect(header?.classList.contains('pinned')).toBe(false);
    expect(container.querySelector('input[type=search]')).toBeNull();
    findButtonByText(header ?? container, 'Ask for something else')?.click();
    await flushMicrotasks();
    expect(document.querySelector('[role=dialog] input[type=search]')).not.toBeNull();
  });

  it('casts a vote on the first tap and retracts it on the second', async () => {
    localStorage.setItem(`pragma.ballot.${A_CONCERT}`, A_BALLOT);
    let ownVotes: readonly string[] = [];
    await renderVotePage((request) => {
      if (request.method === 'POST' && request.url.includes('/votes')) {
        ownVotes = [RIFF_SONG_ID];
        return Promise.resolve(jsonResponse({ roundId: 'round-1', songId: RIFF_SONG_ID }, 201));
      }
      if (request.method === 'DELETE') {
        ownVotes = [];
        return Promise.resolve(jsonResponse({ roundId: 'round-1', songId: RIFF_SONG_ID }));
      }
      return Promise.resolve(jsonResponse(openRoundState(ownVotes)));
    });

    await flushUntil(() => voteRow() !== null);
    expect(voteRow()?.getAttribute('aria-pressed')).toBe('false');

    voteRow()?.click();
    await flushUntil(() => voteRow()?.getAttribute('aria-pressed') === 'true');
    expect(
      fetchStub?.calls.some((call) => call.method === 'POST' && call.url.includes('/votes')),
    ).toBe(true);

    voteRow()?.click();
    await flushUntil(() => voteRow()?.getAttribute('aria-pressed') === 'false');
    expect(fetchStub?.calls.some((call) => call.method === 'DELETE')).toBe(true);
  });

  it('counts the round down in its fixed header, so the songs alone scroll', async () => {
    localStorage.setItem(BALLOT_STORAGE_KEY, A_BALLOT);
    await renderVotePage(() => Promise.resolve(jsonResponse(openRoundState([]))));
    await flushUntil(() => voteRow() !== null);
    const container = tree?.container ?? document.body;
    const header = container.querySelector('[data-page-header]');
    expect(header?.querySelector('[role=timer]')).not.toBeNull();
    expect(header?.contains(voteRow())).toBe(false);
    expect(container.querySelectorAll('ul')).toHaveLength(1);
  });

  it('shows the count the tap moved, before the server has answered', async () => {
    localStorage.setItem(`pragma.ballot.${A_CONCERT}`, A_BALLOT);
    await renderVotePage((request) => {
      if (request.method === 'POST' && request.url.includes('/votes')) {
        return Promise.resolve(jsonResponse({ roundId: 'round-1', songId: RIFF_SONG_ID }, 201));
      }
      return Promise.resolve(jsonResponse(openRoundState([])));
    });
    await flushUntil(() => voteRow() !== null);
    voteRow()?.click();
    await flushUntil(() => voteRow()?.textContent.includes('3') === true);
    expect(voteRow()?.textContent).toContain('3');
  });

  it.each([true, false])(
    'says that the round shown is no longer read once the network is gone, on a phone that says online is %s',
    async (isPhoneOnline) => {
      localStorage.setItem(BALLOT_STORAGE_KEY, A_BALLOT);
      await renderVotePage(() => Promise.resolve(jsonResponse(openRoundState([]))));
      await flushUntil(() => voteRow() !== null);
      expect(readAlert()).toBeNull();

      fetchStub?.restore();
      fetchStub = stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
      onlineManager.setOnline(isPhoneOnline);
      await waitFor(() => expect(readAlert()).toContain('could not be loaded'), {
        timeout: LONGEST_POLL_AND_RETRY_MS,
      });
      expect(voteRow()).not.toBeNull();

      fetchStub.restore();
      fetchStub = stubFetch(() => Promise.resolve(jsonResponse(openRoundState([]))));
      onlineManager.setOnline(true);
      await waitFor(() => expect(readAlert()).toBeNull(), { timeout: LONGEST_POLL_AND_RETRY_MS });
    },
    2 * LONGEST_POLL_AND_RETRY_MS,
  );

  it(
    'keeps counting the votes after the ballot could not be read again',
    async () => {
      const server = { voteCount: 2, isMinting: true };
      const client = await renderVotePage((request) => {
        if (!request.url.includes('/ballot')) {
          return Promise.resolve(jsonResponse(openRoundState([], server.voteCount)));
        }
        return Promise.resolve(
          server.isMinting ? jsonResponse({ ballotToken: A_BALLOT }, 201) : jsonResponse({}, 503),
        );
      });
      await flushUntil(() => voteRow()?.textContent.includes('2') === true);

      server.isMinting = false;
      localStorage.clear();
      await act(
        async () => await client.refetchQueries({ queryKey: audienceKeys.ballot(A_CONCERT) }),
      );
      expect(client.getQueryState(audienceKeys.ballot(A_CONCERT))?.status).toBe('error');

      server.voteCount = 7;
      await waitFor(() => expect(voteRow()?.textContent).toContain('7'), {
        timeout: LONGEST_POLL_AND_RETRY_MS,
      });
    },
    2 * LONGEST_POLL_AND_RETRY_MS,
  );

  it('mints a fresh ballot and sends the vote again when the server refuses the remembered one', async () => {
    localStorage.setItem(BALLOT_STORAGE_KEY, A_STALE_BALLOT);
    await renderVotePage((request) => {
      if (request.url.includes('/ballot')) {
        return Promise.resolve(jsonResponse({ ballotToken: A_BALLOT }, 201));
      }
      if (request.method === 'POST' && request.url.includes('/votes')) {
        const isStale = request.headers.get('x-ballot-token') === A_STALE_BALLOT;
        if (isStale) return Promise.resolve(jsonResponse({ error: 'ballot-required' }, 401));
        return Promise.resolve(jsonResponse({ roundId: 'round-1', songId: RIFF_SONG_ID }, 201));
      }
      return Promise.resolve(jsonResponse(openRoundState([])));
    });

    await flushUntil(() => voteRow() !== null);
    voteRow()?.click();
    await flushUntil(() => localStorage.getItem(BALLOT_STORAGE_KEY) === A_BALLOT);

    const writes = fetchStub?.calls.filter(
      (call) => call.method === 'POST' && call.url.includes('/votes'),
    );
    expect(writes).toHaveLength(2);
    expect(writes?.[0]?.headers.get('x-ballot-token')).toBe(A_STALE_BALLOT);
    expect(writes?.[1]?.headers.get('x-ballot-token')).toBe(A_BALLOT);
    expect(localStorage.getItem(BALLOT_STORAGE_KEY)).toBe(A_BALLOT);
  });

  it('gives up after that one retry rather than minting a ballot per attempt', async () => {
    localStorage.setItem(BALLOT_STORAGE_KEY, A_STALE_BALLOT);
    await renderVotePage((request) => {
      if (request.url.includes('/ballot')) {
        return Promise.resolve(jsonResponse({ ballotToken: A_BALLOT }, 201));
      }
      if (request.method === 'POST' && request.url.includes('/votes')) {
        return Promise.resolve(jsonResponse({ error: 'ballot-required' }, 401));
      }
      return Promise.resolve(jsonResponse(openRoundState([])));
    });

    const writesSoFar = () =>
      fetchStub?.calls.filter((call) => call.method === 'POST' && call.url.includes('/votes')) ??
      [];

    await flushUntil(() => voteRow()?.disabled === false);
    voteRow()?.click();
    await flushUntil(
      () =>
        writesSoFar().length === WRITES_OF_ONE_RETRIED_VOTE &&
        voteRow()?.getAttribute('aria-pressed') === 'false',
    );

    const mints = fetchStub?.calls.filter((call) => call.url.includes('/ballot')) ?? [];
    expect(writesSoFar()).toHaveLength(WRITES_OF_ONE_RETRIED_VOTE);
    expect(mints).toHaveLength(1);
    expect(voteRow()?.getAttribute('aria-pressed')).toBe('false');
  });

  it('carries the ballot token on every write, so the server can tell one browser from another', async () => {
    localStorage.setItem(`pragma.ballot.${A_CONCERT}`, A_BALLOT);
    await renderVotePage((request) => {
      if (request.method === 'POST' && request.url.includes('/votes')) {
        return Promise.resolve(jsonResponse({ roundId: 'round-1', songId: RIFF_SONG_ID }, 201));
      }
      return Promise.resolve(jsonResponse(openRoundState([])));
    });
    await flushUntil(() => voteRow() !== null);
    voteRow()?.click();
    await flushUntil(
      () =>
        fetchStub?.calls.some((call) => call.method === 'POST' && call.url.includes('/votes')) ===
        true,
    );
    const write = fetchStub?.calls.find(
      (call) => call.method === 'POST' && call.url.includes('/votes'),
    );
    expect(write?.headers.get('x-ballot-token')).toBe(A_BALLOT);
  });

  it.each([
    ['a vote', [], 'round-closed', 'The vote is closed.'],
    ['a retraction', [RIFF_SONG_ID], 'round-closed', 'The vote is closed.'],
    ['a vote', [], 'song-not-in-pool', 'The change could not be saved. Try again.'],
  ])(
    'tells the visitor of %s made over %j and refused as %s: %s',
    async (_what, own, error, said) => {
      localStorage.setItem(BALLOT_STORAGE_KEY, A_BALLOT);
      await renderVotePage((request) =>
        Promise.resolve(
          request.method === 'GET'
            ? jsonResponse(openRoundState(own))
            : jsonResponse({ error }, 409),
        ),
      );
      await flushUntil(() => voteRow() !== null);
      voteRow()?.click();
      await flushUntil(() => readAlert() !== null);
      expect(readAlert()).toBe(said);
    },
  );

  it('tells the visitor that the vote is closed when a song is asked for too late', async () => {
    localStorage.setItem(BALLOT_STORAGE_KEY, A_BALLOT);
    await renderVotePage((request) =>
      Promise.resolve(
        request.method === 'GET'
          ? jsonResponse(openRoundState([]))
          : jsonResponse({ error: 'round-closed' }, 409),
      ),
    );
    function AskLate(): JSX.Element {
      const suggest = useSuggestSong();
      const song = { sessionId: A_CONCERT, trackId: 'dz-1', ballotToken: A_BALLOT };
      return <button onClick={() => suggest.mutate(song)}>Ask</button>;
    }
    tree?.unmount();
    tree = mountWithClient(
      createIsolatedQueryClient(),
      <>
        <FailureNotice />
        <AskLate />
      </>,
    );
    findButtonByText(tree.container, 'Ask')?.click();
    await flushUntil(() => readAlert() !== null);
    expect(readAlert()).toBe('The vote is closed.');
  });

  it('says that the vote is closed in French too', async () => {
    localStorage.setItem(BALLOT_STORAGE_KEY, A_BALLOT);
    await i18next.changeLanguage('fr');
    try {
      await renderVotePage((request) =>
        Promise.resolve(
          request.method === 'GET'
            ? jsonResponse(openRoundState([]))
            : jsonResponse({ error: 'round-closed' }, 409),
        ),
      );
      await flushUntil(() => voteRow() !== null);
      voteRow()?.click();
      await flushUntil(() => readAlert() !== null);
      expect(readAlert()).toBe('Le vote est clôturé.');
    } finally {
      await i18next.changeLanguage('en');
    }
  });
});
