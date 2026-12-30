import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../i18n/i18n.setup';
import { AssistantConnections } from '../components/organisms/AssistantConnections';
import { assistantGrantsKeys } from '../lib/queries/assistant-grants.queries';
import { tasksKeys } from '../lib/queries/tasks.queries';
import { DeclarePage } from './DeclarePage';
import { TasksPage } from './TasksPage';

const MEMBER = {
  id: 'm1',
  pseudo: 'Moustache',
  goalPoints: 300,
  isAdmin: false,
  photoVersion: null,
};
const COMPETITION = {
  phase: 'running',
  now: '2027-01-17T11:00:00.000Z',
  startsAt: '2026-12-31T23:00:00.000Z',
  endsAt: '2027-01-31T23:00:00.000Z',
} as const;
const LOAD_FAILURE = 'Impossible de charger';
const GRANT = { id: 'g1', clientName: 'Claude', createdAt: null };

type Answer = () => Promise<Response>;

const refuse: Answer = () => Promise.reject(new TypeError('Failed to fetch'));
const neverAnswer: Answer = () => new Promise(() => undefined);

async function drawWhatTheQueriesSaid(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

async function openThenRefresh(
  page: ReactNode,
  read: { readonly queryKey: readonly unknown[]; readonly data: unknown },
) {
  vi.stubGlobal('fetch', (input: string | URL | Request) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://s');
    return pathname === '/api/successes' ? neverAnswer() : refuse();
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
  });
  client.setQueryData(read.queryKey, read.data);
  render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
  await act(async () => {
    await client.refetchQueries({ queryKey: read.queryKey });
    await drawWhatTheQueriesSaid();
  });
  expect(client.getQueryState(read.queryKey)).toMatchObject({ status: 'error', data: read.data });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('a screen whose refresh fails over what it has already read', () => {
  it('keeps the assistants a member connected, beside the failure', async () => {
    const connected = { grants: [GRANT] };
    await openThenRefresh(<AssistantConnections />, {
      queryKey: assistantGrantsKeys.all,
      data: connected,
    });
    expect(await screen.findByText(LOAD_FAILURE)).toBeTruthy();
    expect(screen.getByText('Claude')).toBeTruthy();
  });

  it('keeps saying no assistant is connected', async () => {
    const connected = { grants: [] };
    await openThenRefresh(<AssistantConnections />, {
      queryKey: assistantGrantsKeys.all,
      data: connected,
    });
    expect(await screen.findByText(LOAD_FAILURE)).toBeTruthy();
    expect(screen.getByText('Aucun assistant connecté')).toBeTruthy();
  });

  it.each([
    ['the tasks page', <TasksPage key="tasks" member={MEMBER} competition={COMPETITION} />],
    [
      'the declaration page',
      <DeclarePage key="declare" member={MEMBER} competition={COMPETITION} />,
    ],
  ])('leaves %s waiting for the successes, whose first read is on its way', async (_name, page) => {
    await openThenRefresh(page, { queryKey: tasksKeys.all, data: { tasks: [] } });
    expect(screen.queryByText(LOAD_FAILURE)).toBeNull();
  });
});
