// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { makeFixtureSettings } from '@site/components/organisms/board-fixtures.core';
import { AccountScreen } from '@site/components/organisms/account/AccountScreen';
import { GroupScreen } from '@site/components/organisms/groups/GroupScreen';
import { GroupsScreen } from '@site/components/organisms/groups/GroupsScreen';
import { GameSummaryScreen } from '@site/components/organisms/history/GameSummaryScreen';
import { HistoryScreen } from '@site/components/organisms/history/HistoryScreen';
import { StatisticsScreen } from '@site/components/organisms/history/StatisticsScreen';
import { ReplayScreen } from '@site/components/organisms/replay/ReplayScreen';
import { forgetSeat, saveSeatToken } from '@site/lib/device-profile.store';
import { FIXTURE_CODE, makeFixtureCache, makeFixtureView } from '@site/lib/game-cache.test-utils';
import { type Query, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18next from 'i18next';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GamePage } from './GamePage';

const GROUPS_PATH = '/api/groups';
const GROUP_PATH = '/api/groups/g1';
const LEADERBOARD_PATH = '/api/groups/g1/leaderboard';
const HISTORY_PATH = '/api/me/history';
const STATISTICS_PATH = `/api/games/${FIXTURE_CODE}/statistics`;
const REPLAY_PATH = `/api/games/${FIXTURE_CODE}/replay`;
const PLAYER_PATH = '/api/me';
const GAME_PATH = `/api/games/${FIXTURE_CODE}`;
const SERVER_FAILURE = 500;
const NOT_FOUND = 404;

const LOBBY = {
  ...makeFixtureCache({ status: 'lobby' }),
  view: makeFixtureView({ phase: 'lobby', setup: null }),
};

const ANSWERS: Readonly<Record<string, unknown>> = {
  [GROUPS_PATH]: { groups: [] },
  [GROUP_PATH]: {
    group: {
      id: 'g1',
      name: 'Jeudi soir',
      createdAt: '2026-12-01T20:00:00.000Z',
      members: [{ playerId: 'p1', nickname: 'Ada', colour: 'red', isYou: true }],
      gamesPlayed: 0,
      lastPlayedAt: null,
      liveGame: null,
    },
  },
  [LEADERBOARD_PATH]: { rows: [], games: [] },
  [HISTORY_PATH]: { games: [], next: null },
  [STATISTICS_PATH]: {
    code: FIXTURE_CODE,
    groupId: null,
    groupOffer: null,
    finishedAt: '2026-12-20T21:52:00.000Z',
    seats: [
      { seat: 0, kind: 'human', nickname: 'Ada', colour: 'red', botLevel: null, points: 10 },
      { seat: 1, kind: 'human', nickname: 'Bob', colour: 'blue', botLevel: null, points: 6 },
    ],
    statistics: {
      dice: [],
      rollCount: 0,
      tallies: [],
      pointsOverTime: [],
      finalPoints: [10, 6],
      winner: 0,
      longestRoad: null,
      largestArmy: null,
      keyMoments: [],
      durationSeconds: 60,
      turnCount: 1,
    },
  },
  [REPLAY_PATH]: {
    code: FIXTURE_CODE,
    replay: { state: { settings: makeFixtureSettings('base') }, records: [] },
  },
  [PLAYER_PATH]: { player: null },
  [GAME_PATH]: LOBBY,
};

const nothing = () => undefined;
const say = i18next.getFixedT('fr');
const group = (
  <GroupScreen
    groupId="g1"
    onBack={nothing}
    onHome={nothing}
    onOpenGame={nothing}
    onOpenSummary={nothing}
    onOpenReplay={nothing}
    onLeft={nothing}
  />
);
const summary = (
  <GameSummaryScreen
    code={FIXTURE_CODE}
    onBack={nothing}
    onOpenStatistics={nothing}
    onOpenReplay={nothing}
    onOpenGroup={nothing}
  />
);
const replay = <ReplayScreen code={FIXTURE_CODE} onBack={nothing} />;

const CASES = [
  {
    name: 'the list of groups',
    page: <GroupsScreen onBack={nothing} onOpenGroup={nothing} />,
    path: GROUPS_PATH,
    kept: say('list.emptyWithoutSession', { ns: 'groups' }),
  },
  { name: 'a group', page: group, path: GROUP_PATH, kept: 'Jeudi soir' },
  {
    name: 'the ranking of a group',
    page: group,
    path: LEADERBOARD_PATH,
    kept: say('board.empty', { ns: 'groups' }),
  },
  {
    name: 'the history',
    page: <HistoryScreen onBack={nothing} onOpenSummary={nothing} onOpenGame={nothing} />,
    path: HISTORY_PATH,
    kept: say('empty', { ns: 'history' }),
  },
  {
    name: 'the statistics of a game',
    page: <StatisticsScreen code={FIXTURE_CODE} onBack={nothing} />,
    path: STATISTICS_PATH,
    kept: say('stats.received', { ns: 'history' }),
  },
  { name: 'the summary of a game', page: summary, path: STATISTICS_PATH, kept: 'Ada' },
  { name: 'a replay, from its records', page: replay, path: REPLAY_PATH, kept: '0' },
  { name: 'a replay, from its seats', page: replay, path: STATISTICS_PATH, kept: '0' },
  {
    name: 'the account',
    page: <AccountScreen search="" onBack={nothing} onLeaveLink={nothing} />,
    path: PLAYER_PATH,
    kept: say('signIn.submit', { ns: 'account' }),
  },
  { name: 'a game', page: <GamePage code={FIXTURE_CODE} />, path: GAME_PATH, kept: 'Hugo' },
] as const;

function hasFailed(query: Query): boolean {
  return query.state.status === 'error' && query.state.data !== undefined;
}

async function openPage(page: ReactNode, path: string, status: number, isLost: boolean) {
  const connection = { isLost };
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
    const isRefused = connection.isLost && pathname === path;
    return await Promise.resolve(
      isRefused
        ? Response.json({ error: 'unexpected-failure' }, { status })
        : Response.json(ANSWERS[pathname] ?? {}),
    );
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0 } },
  });
  render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
  await waitFor(() => expect(client.isFetching()).toBe(0));
  return { client, connection };
}

async function openThenLose(page: ReactNode, path: string, status: number) {
  const { client, connection } = await openPage(page, path, status, false);
  return async () => {
    connection.isLost = true;
    await act(async () => {
      await client.refetchQueries({ type: 'active' });
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });
    expect(client.getQueryCache().findAll({ predicate: hasFailed })).toHaveLength(1);
  };
}

function prepareDevice() {
  beforeEach(async () => {
    await i18next.changeLanguage('fr');
    saveSeatToken(FIXTURE_CODE, 'token');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    forgetSeat(FIXTURE_CODE);
  });
}

// @FollowsBlueprint test-component-render
describe('a screen whose refresh fails over what it has already read', () => {
  prepareDevice();

  it.each(CASES)('keeps $name as it was', async ({ page, path, kept }) => {
    const loseTheRefresh = await openThenLose(page, path, SERVER_FAILURE);
    await waitFor(() => expect(document.body.textContent).toContain(kept));
    const before = document.body.textContent;
    await loseTheRefresh();
    expect(document.body.textContent).toBe(before);
  });

  it('says a game is gone once the server no longer knows it', async () => {
    const page = <GamePage code={FIXTURE_CODE} />;
    const loseTheRefresh = await openThenLose(page, GAME_PATH, NOT_FOUND);
    await loseTheRefresh();
    expect(screen.getByText(say('missing', { ns: 'lobby' }))).toBeTruthy();
  });
});

describe('a screen whose first reading fails', () => {
  prepareDevice();

  it.each(CASES)('says so for $name, and reads it on a retry', async ({ page, path, kept }) => {
    const { connection } = await openPage(page, path, SERVER_FAILURE, true);
    const retry = await screen.findByRole('button', { name: say('retry', { ns: 'replay' }) });
    expect(screen.getByRole('alert').textContent).not.toBe('');
    connection.isLost = false;
    await userEvent.click(retry);
    await waitFor(() => expect(document.body.textContent).toContain(kept));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
