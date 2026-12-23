// @vitest-environment jsdom
import {
  type MutationMeta,
  type QueryClient,
  QueryClientProvider,
  type QueryMeta,
  useMutation,
  useQuery,
} from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { i18next } from '../../i18n/i18n.setup';
import { ChangeSetAsideError } from '../../lib/change-set-aside.utils';
import { SAID_BY_SCREEN } from '../../lib/failure-notice.core';
import {
  createIsolatedQueryClient,
  deferred,
  flushTasks,
} from '../../lib/queries/queries.test-utils';
import { NetworkDropError } from '../../lib/read-batch.core';
import { Sheet } from '../molecules/Sheet';
import { FailureNotice } from './FailureNotice';

const READ_FAILED = 'The latest data could not be loaded. Check the connection.';
const WRITE_FAILED = 'The change could not be saved. Try again.';
const SONGS_KEY = ['songs'];

interface SongsScreenProps {
  readonly read: () => Promise<unknown>;
  readonly meta?: QueryMeta;
}

function SongsScreen({ read, meta }: SongsScreenProps): JSX.Element {
  const songs = useQuery({ queryKey: SONGS_KEY, queryFn: read, meta });
  return <p>{songs.status}</p>;
}

interface SaveSheetProps {
  readonly save: () => Promise<unknown>;
  readonly meta?: MutationMeta;
}

function SaveSheet({ save, meta }: SaveSheetProps): JSX.Element {
  const change = useMutation({ mutationFn: save, meta });
  return <input aria-label="Save" type="button" onClick={() => change.mutate()} />;
}

function SheetOverThePage({ read }: SongsScreenProps): JSX.Element {
  return (
    <Sheet title="Edit" label="Edit" onClose={() => undefined}>
      <SongsScreen read={read} />
    </Sheet>
  );
}

function around(client: QueryClient, screenShown: ReactNode): JSX.Element {
  return (
    <QueryClientProvider client={client}>
      <FailureNotice />
      {screenShown}
    </QueryClientProvider>
  );
}

function refuseRead(): Promise<never> {
  return Promise.reject(new Error('songs 500'));
}

function readAlerts(): readonly (string | null)[] {
  return screen.queryAllByRole('alert').map((alert) => alert.textContent);
}

// @FollowsBlueprint test-component-render
describe('FailureNotice', () => {
  let client: QueryClient;

  beforeEach(async () => {
    await i18next.changeLanguage('en');
    client = createIsolatedQueryClient();
  });

  afterEach(cleanup);

  it('tells a failed read once, through a retry, until the answer comes', async () => {
    const answers = [Promise.reject(new Error('songs 500'))];
    const retry = deferred<unknown>();
    render(around(client, <SongsScreen read={() => answers.shift() ?? retry.promise} />));
    expect(await screen.findByText(READ_FAILED)).toBeTruthy();

    act(() => void client.refetchQueries({ queryKey: SONGS_KEY }));
    await screen.findByText('pending');
    await flushTasks();
    expect(readAlerts()).toEqual([READ_FAILED]);

    retry.resolve([]);
    await waitFor(() => expect(readAlerts()).toEqual([]));
  });

  it('tells a failed read over a saved copy', async () => {
    client.setQueryData(SONGS_KEY, [], { updatedAt: 1 });
    render(around(client, <SongsScreen read={refuseRead} />));
    expect(await screen.findByText(READ_FAILED)).toBeTruthy();
  });

  it('forgets a failed read with the screen that waited for it', async () => {
    const view = render(around(client, <SongsScreen read={refuseRead} />));
    await screen.findByText(READ_FAILED);
    view.rerender(around(client, null));
    await waitFor(() => expect(readAlerts()).toEqual([]));
  });

  it('leaves a marked read to its screen, through a retry too', async () => {
    const answers = [Promise.reject(new Error('songs 404'))];
    const read = (): Promise<unknown> => answers.shift() ?? new Promise(() => undefined);
    const saysThis404 = {
      isSaidByScreen: (error: unknown) => error instanceof Error && error.message === 'songs 404',
    };
    render(around(client, <SongsScreen read={read} meta={saysThis404} />));
    await screen.findByText('error');
    act(() => void client.refetchQueries({ queryKey: SONGS_KEY }));
    await screen.findByText('pending');
    await flushTasks();
    expect(readAlerts()).toEqual([]);
  });

  it('tells a refused change nobody marked, until the member closes it', async () => {
    render(around(client, <SaveSheet save={() => Promise.reject(new Error('save 422'))} />));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(WRITE_FAILED)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close this message' }));
    await waitFor(() => expect(readAlerts()).toEqual([]));
  });

  it('drops the sentence once the same change goes through', async () => {
    const answers = [Promise.reject(new Error('save 422'))];
    render(around(client, <SaveSheet save={() => answers.shift() ?? Promise.resolve()} />));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText(WRITE_FAILED);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(readAlerts()).toEqual([]));
  });

  it('says that a change cut by the network needs it, and nothing for one set aside', async () => {
    const answers = [
      () => Promise.reject(new ChangeSetAsideError()),
      () => Promise.reject(new NetworkDropError('songs')),
    ];
    render(around(client, <SaveSheet save={async () => await answers.shift()?.()} />));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await flushTasks();
    expect(readAlerts()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/^This needs the network/)).toBeTruthy();
  });

  it('leaves a marked refusal to its sheet, and tells it when the sheet is gone first', async () => {
    const answers = [deferred<unknown>(), deferred<unknown>()];
    const [whileOpen, onceGone] = answers;
    const save = async (): Promise<never> => {
      await answers.shift()?.promise;
      throw new Error('save 422');
    };
    const view = render(around(client, <SaveSheet save={save} meta={SAID_BY_SCREEN} />));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    whileOpen?.resolve(null);
    await flushTasks();
    expect(readAlerts()).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    view.rerender(around(client, null));
    onceGone?.resolve(null);
    expect(await screen.findByText(WRITE_FAILED)).toBeTruthy();
  });

  it('tells a marked refusal that a second change of the same sheet took the place of', async () => {
    const first = deferred<unknown>();
    const answers = [first.promise.then(refuseRead), new Promise(() => undefined)];
    const save = (): Promise<unknown> => answers.shift() ?? Promise.resolve();
    render(around(client, <SaveSheet save={save} meta={SAID_BY_SCREEN} />));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(answers).toHaveLength(0));
    first.resolve(null);
    expect(await screen.findByText(WRITE_FAILED)).toBeTruthy();
  });

  it('speaks the language of the member, over an open sheet that still lets it be touched', async () => {
    await i18next.changeLanguage('fr');
    render(around(client, <SheetOverThePage read={refuseRead} />));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(
      'Les dernières données n’ont pas pu être chargées. Vérifie la connexion.',
    );
    expect(screen.getByRole('dialog', { name: 'Edit' })).toBeTruthy();
    expect(alert.closest('[inert], [aria-hidden="true"]')).toBeNull();
    expect(alert.closest('[data-failure-notice]')?.classList.contains('z-55')).toBe(true);
  });
});
