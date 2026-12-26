// @vitest-environment jsdom
import { FailureNotice } from './FailureNotice';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { i18next } from '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { audienceKeys } from '../../lib/queries/audience.queries';
import { VotingRoundPanel } from './VotingRoundPanel';

const A_CONCERT = 'aaaaaaaa-1111-4111-8111-111111111111';
const ROUND_MS = 30_000;

function openRound() {
  const openedAt = new Date();
  return {
    id: 'bbbbbbbb-2222-4222-8222-222222222222',
    openedAt: openedAt.toISOString(),
    closesAt: new Date(openedAt.getTime() + ROUND_MS).toISOString(),
    remainingSeconds: 30,
    isOpen: true,
    isSettled: false,
    winningSongId: null,
  };
}

function stateWith(pool: readonly Record<string, unknown>[], round: object | null = openRound()) {
  return {
    state: {
      round,
      pool,
      ownVotes: [],
      ballotCount: 3,
      capacity: 100,
    },
  };
}

async function openStandings(): Promise<void> {
  fireEvent.click(await screen.findByRole('tab', { name: 'Standings' }));
}

// @FollowsBlueprint test-component-render
describe('the panel the band watches from the stage', () => {
  let fetchStub: ReturnType<typeof stubFetch> | null = null;

  function renderPanel(
    pool: readonly Record<string, unknown>[],
    openRoundVariant?: 'primary' | 'secondary',
  ): void {
    fetchStub = stubFetch((request) => {
      if (request.url.includes('/rounds')) return Promise.resolve(jsonResponse({ rounds: [] }));
      return Promise.resolve(jsonResponse(stateWith(pool)));
    });
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <FailureNotice />
        <VotingRoundPanel
          sessionId={A_CONCERT}
          openRoundVariant={openRoundVariant}
          pinnedArea={null}
        />
      </QueryClientProvider>,
    );
  }

  function renderPanelWithNoRoundEver(pool: readonly Record<string, unknown>[]): void {
    fetchStub = stubFetch((request) => {
      if (request.url.includes('/rounds')) return Promise.resolve(jsonResponse({ rounds: [] }));
      return Promise.resolve(jsonResponse(stateWith(pool, null)));
    });
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <FailureNotice />
        <VotingRoundPanel sessionId={A_CONCERT} pinnedArea={null} />
      </QueryClientProvider>,
    );
  }

  afterEach(() => {
    cleanup();
    onlineManager.setOnline(true);
    fetchStub?.restore();
    fetchStub = null;
  });

  it('shows the live standing, so the band knows what the room is choosing', async () => {
    renderPanel([
      {
        songId: 'song-1',
        title: 'Slow Burn',
        artist: 'The Embers',
        status: 'concert_ready',
        voteCount: 7,
        isSuggestion: false,
      },
      {
        songId: 'song-2',
        title: 'Afterglow',
        artist: 'Nova Reef',
        status: 'concert_ready',
        voteCount: 2,
        isSuggestion: false,
      },
    ]);
    await openStandings();
    await waitFor(() => {
      expect(screen.getByText('Slow Burn')).toBeTruthy();
    });
    expect(screen.getByText('Afterglow')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
  });

  it('shows a song the room asked for, marked as not necessarily concert ready', async () => {
    renderPanel([
      {
        songId: 'song-3',
        title: 'Get Lucky',
        artist: 'Daft Punk',
        status: 'idea',
        voteCount: 4,
        isSuggestion: true,
      },
    ]);
    await openStandings();
    await waitFor(() => {
      expect(screen.getByText('Get Lucky')).toBeTruthy();
    });
    expect(screen.getByText('asked for by the room')).toBeTruthy();
  });

  it('shows the vote, the standings or the rounds one at a time, from three tabs', async () => {
    renderPanel([]);
    expect(await screen.findByRole('button', { name: /thirty-second round/ })).toBeTruthy();
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Vote', 'Standings', 'Rounds']);
    expect(screen.queryByText(/Nothing to vote for yet/)).toBeNull();
    await openStandings();
    expect(screen.queryByRole('button', { name: /thirty-second round/ })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Rounds' }));
    expect(screen.queryByText(/Nothing to vote for yet/)).toBeNull();
    expect(screen.getByRole('list', { name: 'Rounds' })).toBeTruthy();
  });

  it('says the pool is empty rather than showing nothing at all', async () => {
    renderPanel([]);
    await openStandings();
    await waitFor(() => {
      expect(screen.getByText(/Nothing to vote for yet/)).toBeTruthy();
    });
  });

  it('draws the open round button as a secondary pill where the page already has a primary', async () => {
    renderPanel([], 'secondary');
    const openRoundButton = await screen.findByRole('button', { name: /thirty-second round/ });
    expect(openRoundButton.dataset.variant).toBe('secondary');
  });

  it('shows no result before any round was opened, only how to open one and the address', async () => {
    renderPanelWithNoRoundEver([
      {
        songId: 'song-1',
        title: 'Slow Burn',
        artist: 'The Embers',
        status: 'concert_ready',
        voteCount: 0,
        isSuggestion: false,
      },
    ]);
    expect(await screen.findByRole('button', { name: /thirty-second round/ })).toBeTruthy();
    await waitFor(() => expect(fetchStub?.calls.length).toBeGreaterThanOrEqual(2));
    expect(screen.queryByText('Slow Burn')).toBeNull();
    expect(screen.queryByText(/ballot/i)).toBeNull();
    expect(screen.getByText(/\/vote\//)).toBeTruthy();
  });

  it.each([
    [
      'is cut',
      () => Promise.reject(new TypeError('Failed to fetch')),
      'This needs the network. Check the connection, then try again.',
    ],
    [
      'is refused',
      () => Promise.resolve(jsonResponse({ error: 'boom' }, 500)),
      i18next.t('common.writeFailed'),
    ],
    [
      'finds a round already open',
      () => Promise.resolve(jsonResponse({ error: 'round-already-open' }, 409)),
      i18next.t('audience.roundAlreadyOpen'),
    ],
  ])('says why the round did not open when the request %s', async (_case, answerPost, message) => {
    fetchStub = stubFetch((request) => {
      if (request.method === 'POST') return answerPost();
      if (request.url.includes('/rounds')) return Promise.resolve(jsonResponse({ rounds: [] }));
      return Promise.resolve(jsonResponse(stateWith([], null)));
    });
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <FailureNotice />
        <VotingRoundPanel sessionId={A_CONCERT} pinnedArea={null} />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: i18next.t('audience.openRound') }));
    expect((await screen.findByRole('alert')).textContent).toBe(message);
  });

  it('wraps the name of the song a round chose, even one word wider than the phone', async () => {
    const winner = { winningSongId: 'song-1', winningSongTitle: 'Supercali'.repeat(12) };
    fetchStub = stubFetch((request) => {
      if (!request.url.includes('/rounds')) return Promise.resolve(jsonResponse(stateWith([])));
      const settled = { ...openRound(), ...winner, isOpen: false, isSettled: true };
      return Promise.resolve(jsonResponse({ rounds: [settled] }));
    });
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <VotingRoundPanel sessionId={A_CONCERT} pinnedArea={null} />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('tab', { name: i18next.t('audience.parts.rounds') }));
    const { classList } = await screen.findByText(new RegExp(winner.winningSongTitle));
    expect(classList.contains('break-words')).toBe(true);
    expect(classList.contains('min-w-0')).toBe(true);
  });

  it('says that the state of the vote could not be loaded, never that nothing runs and nobody voted', async () => {
    onlineManager.setOnline(false);
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(audienceKeys.rounds(A_CONCERT), { rounds: [openRound()] });
    render(
      <QueryClientProvider client={queryClient}>
        <FailureNotice />
        <VotingRoundPanel sessionId={A_CONCERT} pinnedArea={null} />
      </QueryClientProvider>,
    );
    expect(await screen.findAllByText(i18next.t('common.readFailed'))).toHaveLength(1);
    expect(screen.queryByText(i18next.t('audience.standingEmpty'))).toBeNull();
    expect(screen.queryByText(i18next.t('audience.panelIdle'))).toBeNull();
    expect(document.body.textContent).not.toContain('Ballots cast');
  });
});
