// @vitest-environment jsdom
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { authKeys } from '../../lib/queries/auth';
import { editionKeys } from '../../lib/queries/editions';
import { registrationKeys } from '../../lib/queries/registration.queries';
import { useFirstReadFailure } from './first-read-failure.hook';

const GENERIC = 'registration.error.generic';
const PAYMENT = { name: 'payment', editionSlug: '' } as const;

const readAccount = vi.fn<() => Promise<unknown>>();
const readEdition = vi.fn<() => Promise<unknown>>();
const readElsewhere = vi.fn<() => Promise<unknown>>();

function Page() {
  useQuery({ queryKey: authKeys.signedInAccount(), queryFn: readAccount });
  useQuery({ queryKey: editionKeys.current(), queryFn: readEdition });
  return null;
}

function Probe() {
  const { sentenceKey, isReadingAgain, readAgain } = useFirstReadFailure(PAYMENT);
  return (
    <button type="button" aria-busy={isReadingAgain} onClick={readAgain}>
      {sentenceKey ?? 'nothing'}
    </button>
  );
}

const probe = () => screen.getByRole('button');

async function openProbe(): Promise<QueryClient> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await client
    .query({ queryKey: registrationKeys.profile(), queryFn: readElsewhere })
    .catch(() => undefined);
  render(
    <QueryClientProvider client={client}>
      <Probe />
      <Page />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(client.isFetching()).toBe(0));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return client;
}

// @FollowsBlueprint test-hook-probe
describe('useFirstReadFailure', () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('says nothing of a failed read no part of the page asks for', async () => {
    readAccount.mockResolvedValue({ account: { id: 'a1' } });
    readEdition.mockResolvedValue({ edition: null });
    readElsewhere.mockRejectedValue(new Error('refused'));
    await openProbe();
    expect(probe().textContent).toBe('nothing');
    expect(probe().getAttribute('aria-busy')).toBe('false');
  });

  it('asks nothing more of a visitor who is signed out', async () => {
    readAccount.mockResolvedValue({ account: null });
    readEdition.mockRejectedValue(new Error('refused'));
    readElsewhere.mockResolvedValue({ profile: null });
    await openProbe();
    expect(probe().textContent).toBe('nothing');
  });

  it('reads again only what the page still misses, and is busy until it is read', async () => {
    readAccount.mockResolvedValue({ account: { id: 'a1' } });
    readEdition.mockRejectedValue(new Error('refused'));
    readElsewhere.mockRejectedValue(new Error('refused'));
    await openProbe();
    expect(probe().textContent).toBe(GENERIC);

    const answers: ((edition: unknown) => void)[] = [];
    readEdition.mockImplementation(
      async () =>
        new Promise((resolve) => {
          answers.push(resolve);
        }),
    );
    act(() => {
      probe().click();
    });
    await waitFor(() => expect(answers).toHaveLength(1));
    expect(probe().getAttribute('aria-busy')).toBe('true');
    expect(probe().textContent).toBe(GENERIC);

    answers[0]?.({ edition: null });
    await waitFor(() => expect(probe().getAttribute('aria-busy')).toBe('false'));
    await waitFor(() => expect(probe().textContent).toBe('nothing'));
    expect(readAccount).toHaveBeenCalledTimes(1);
    expect(readElsewhere).toHaveBeenCalledTimes(1);
  });
});
