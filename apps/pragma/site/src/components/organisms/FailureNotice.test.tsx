// @vitest-environment jsdom
import { type QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../lib/api.client';
import { i18next } from '../../i18n/i18n.setup';
import { RefusedChangeError } from '../../lib/band/change-runner.setup';
import { buildRefusedChange } from '../../lib/band/refused-changes.test-utils';
import { writeKeepingStaleness } from '../../lib/queries/cache-write.queries';
import {
  createIsolatedQueryClient,
  deferred,
  flushTasks,
} from '../../lib/queries/queries.test-utils';
import { noteMemberScreen } from '../../lib/failure-notice.store';
import { NOTICE_HEIGHT_PROPERTY } from '../../lib/page-header-room.adapter';
import { noteNewVersion } from '../../lib/new-version.store';
import { NetworkDropError } from '../../lib/read-batch.core';
import { FailureSentence } from '../molecules/FailureSentence';
import { Sheet } from '../molecules/Sheet';
import * as recovery from '../../lib/recovery.adapter';
import { FailureNotice } from './FailureNotice';

const READ_FAILED = 'The latest data could not be loaded. Check the connection.';
const WRITE_FAILED = 'The change could not be saved. Try again.';
const SONGS_KEY = ['songs'];

interface SongsScreenProps {
  readonly read: () => Promise<unknown>;
  readonly sentence?: string;
  readonly isSentenceKept?: boolean;
}

function SongsScreen({ read, sentence, isSentenceKept }: SongsScreenProps): JSX.Element {
  const songs = useQuery({ queryKey: SONGS_KEY, queryFn: read, retryOnMount: false });
  const isFailing = songs.error !== null || (isSentenceKept === true && songs.errorUpdateCount > 0);
  return (
    <>
      <p>{songs.status}</p>
      {!isFailing || sentence === undefined ? null : (
        <FailureSentence error={songs.error}>{sentence}</FailureSentence>
      )}
    </>
  );
}

interface SaveSheetProps {
  readonly save: () => Promise<unknown>;
  readonly sentence?: string;
}

function SaveSheet({ save, sentence }: SaveSheetProps): JSX.Element {
  const change = useMutation({ mutationFn: save });
  return (
    <>
      <input aria-label="Save" type="button" onClick={() => change.mutate()} />
      {change.error === null || sentence === undefined ? null : (
        <FailureSentence error={change.error}>{sentence}</FailureSentence>
      )}
    </>
  );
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

function MemberScreen({ read }: SongsScreenProps): JSX.Element {
  return (
    <div ref={noteMemberScreen}>
      <SongsScreen read={read} />
    </div>
  );
}

function refuseRead(): Promise<never> {
  return Promise.reject(new Error('songs 500'));
}

function cutRead(): Promise<never> {
  return Promise.reject(new NetworkDropError('songs'));
}

function readDeletedSong(): Promise<never> {
  return Promise.reject(new ApiError(404, 'song 404', null));
}

function readAlerts(): readonly (string | null)[] {
  return screen.queryAllByRole('alert').map((alert) => alert.textContent);
}

function heightKeptBy(holder: HTMLElement): string {
  return holder.style.getPropertyValue(NOTICE_HEIGHT_PROPERTY);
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

  it('reads again what it says could not be loaded, and nothing else', async () => {
    const readAgain = vi.fn<() => Promise<unknown>>(refuseRead);
    const readOnce = vi.fn(async () => await Promise.resolve([]));
    await client.query({ queryKey: ['bars'], queryFn: readOnce });
    render(around(client, <SongsScreen read={readAgain} />));
    const retry = await screen.findByRole('button', { name: 'Try again' });
    const readsBefore = readAgain.mock.calls.length;
    readAgain.mockResolvedValue([]);
    fireEvent.click(retry);
    await screen.findByText('success');
    expect(readAlerts()).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(readAgain).toHaveBeenCalledTimes(readsBefore + 1);
    expect(readOnce).toHaveBeenCalledOnce();
  });

  it('offers no other try for a record that is gone', async () => {
    render(around(client, <SongsScreen read={readDeletedSong} />));
    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('tells a failed read over a saved copy', async () => {
    client.setQueryData(SONGS_KEY, [], { updatedAt: 1 });
    render(around(client, <SongsScreen read={refuseRead} />));
    expect(await screen.findByText(READ_FAILED)).toBeTruthy();
  });

  describe('with no network', () => {
    const network = vi.spyOn(navigator, 'onLine', 'get');

    function setNetwork(isOnline: boolean): void {
      network.mockReturnValue(isOnline);
      act(() => void window.dispatchEvent(new Event(isOnline ? 'online' : 'offline')));
    }

    afterEach(() => setNetwork(true));

    it('leaves a failed read over held data to the offline banner, also as the network returns', async () => {
      client.setQueryData(SONGS_KEY, []);
      await client.invalidateQueries({ queryKey: SONGS_KEY });
      const readAgain = deferred<Promise<never>>();
      const read = vi.fn<() => Promise<unknown>>(refuseRead);
      render(around(client, <MemberScreen read={read} />));
      expect((await screen.findByRole('alert')).textContent).toBe(READ_FAILED);

      read.mockReturnValue(readAgain.promise);
      setNetwork(false);
      await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
      setNetwork(true);
      await act(flushTasks);
      expect(screen.queryByRole('alert')).toBeNull();

      readAgain.resolve(refuseRead());
      expect((await screen.findByRole('alert')).textContent).toBe(READ_FAILED);
    });

    it('tells a failed read when the phone holds nothing of it', async () => {
      setNetwork(false);
      render(around(client, <SongsScreen read={refuseRead} />));
      expect((await screen.findByRole('alert')).textContent).toBe(READ_FAILED);
    });
  });

  describe('with a network that fails while the phone says it is online', () => {
    it('leaves the cut read over held data to the offline pill, until the server answers an error', async () => {
      client.setQueryData(SONGS_KEY, [], { updatedAt: 1 });
      const read = vi.fn<() => Promise<unknown>>(cutRead);
      render(around(client, <MemberScreen read={read} />));
      await screen.findByText('error');
      await act(flushTasks);
      expect(readAlerts()).toEqual([]);
      read.mockImplementation(refuseRead);
      act(() => void client.refetchQueries({ queryKey: SONGS_KEY }));
      expect((await screen.findByRole('alert')).textContent).toBe(READ_FAILED);
    });

    it('tells a visitor the cut read over held data, and no more once a member screen shows it', async () => {
      client.setQueryData(SONGS_KEY, [], { updatedAt: 1 });
      const view = render(around(client, <SongsScreen read={cutRead} />));
      expect((await screen.findByRole('alert')).textContent).toBe(READ_FAILED);
      view.rerender(around(client, <MemberScreen read={cutRead} />));
      await waitFor(() => expect(readAlerts()).toEqual([]));
      view.rerender(around(client, <SongsScreen read={cutRead} />));
      expect((await screen.findByRole('alert')).textContent).toBe(READ_FAILED);
    });

    it('tells the cut read of data the phone does not hold', async () => {
      render(around(client, <SongsScreen read={cutRead} />));
      expect((await screen.findByRole('alert')).textContent).toBe(READ_FAILED);
    });
  });

  it('keeps telling a failed read when a change is written over the saved copy, until a read is answered', async () => {
    client.setQueryData(SONGS_KEY, [], { updatedAt: 1 });
    const answers: Promise<unknown>[] = [refuseRead(), Promise.resolve([])];
    render(around(client, <SongsScreen read={() => answers.shift() ?? refuseRead()} />));
    await screen.findByText(READ_FAILED);
    act(() => writeKeepingStaleness(client, SONGS_KEY, ['typed']));
    await flushTasks();
    expect(readAlerts()).toEqual([READ_FAILED]);
    act(() => void client.refetchQueries({ queryKey: SONGS_KEY }));
    await waitFor(() => expect(readAlerts()).toEqual([]));
  });

  it('says that a deleted record cannot be found, without blaming the connection', async () => {
    client.setQueryData(SONGS_KEY, [], { updatedAt: 1 });
    render(around(client, <SongsScreen read={readDeletedSong} />));
    await screen.findByRole('alert');
    expect(readAlerts()).toEqual([
      'Something on this page cannot be found. It may have been deleted.',
    ]);
  });

  it('forgets a failed read with the screen that waited for it', async () => {
    const view = render(around(client, <SongsScreen read={refuseRead} />));
    await screen.findByText(READ_FAILED);
    view.rerender(around(client, null));
    await waitFor(() => expect(readAlerts()).toEqual([]));
  });

  it('is quiet about the read a screen says itself, only while its sentence is there', async () => {
    const answers = [Promise.reject(new Error('songs 404'))];
    const read = (): Promise<unknown> => answers.shift() ?? new Promise(() => undefined);
    const view = render(around(client, <SongsScreen read={read} sentence="Songs are gone." />));
    await screen.findByText('Songs are gone.');
    expect(readAlerts()).toEqual(['Songs are gone.']);
    act(() => void client.refetchQueries({ queryKey: SONGS_KEY }));
    await screen.findByText('pending');
    await flushTasks();
    view.rerender(around(client, <SongsScreen read={read} />));
    await flushTasks();
    expect(readAlerts()).toEqual([READ_FAILED]);
  });

  it('is quiet through a retry when the sentence of the screen stays', async () => {
    const answers = [Promise.reject(new Error('songs 404'))];
    const read = (): Promise<unknown> => answers.shift() ?? new Promise(() => undefined);
    render(around(client, <SongsScreen read={read} sentence="Songs are gone." isSentenceKept />));
    await screen.findByText('Songs are gone.');
    act(() => void client.refetchQueries({ queryKey: SONGS_KEY }));
    await screen.findByText('pending');
    await flushTasks();
    expect(readAlerts()).toEqual(['Songs are gone.']);
  });

  it('tells a failed read once the second of two sentences about it is gone', async () => {
    const sentence = <SongsScreen read={refuseRead} sentence="Songs are gone." />;
    const view = render(
      around(
        client,
        <>
          {sentence}
          {sentence}
        </>,
      ),
    );
    await screen.findAllByText('Songs are gone.');
    view.rerender(around(client, <>{sentence}</>));
    await flushTasks();
    expect(readAlerts()).toEqual(['Songs are gone.']);
  });

  it('never paints a failure a screen says in the same commit', async () => {
    const painted: string[] = [];
    const watch = new MutationObserver(() => painted.push(document.body.textContent));
    render(
      around(
        client,
        <SaveSheet save={() => Promise.reject(new Error('save 422'))} sentence="Not kept." />,
      ),
    );
    watch.observe(document.body, { childList: true, subtree: true });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Not kept.');
    await flushTasks();
    watch.disconnect();
    expect(painted.some((text) => text.includes('Not kept.'))).toBe(true);
    expect(painted.filter((text) => text.includes(WRITE_FAILED))).toEqual([]);
  });

  it('tells a refused change nobody said, until the member closes it', async () => {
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
      () => Promise.reject(new RefusedChangeError(buildRefusedChange(), true)),
      () => Promise.reject(new NetworkDropError('songs')),
    ];
    render(around(client, <SaveSheet save={async () => await answers.shift()?.()} />));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await flushTasks();
    expect(readAlerts()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/^This needs the network/)).toBeTruthy();
  });

  it('leaves a refusal to the sentence of its sheet, for good, and tells it when the sheet closed first', async () => {
    const answers = [deferred<unknown>(), deferred<unknown>()];
    const [whileOpen, onceGone] = answers;
    const save = async (): Promise<never> => {
      await answers.shift()?.promise;
      throw new Error('save 422');
    };
    const sheet = <SaveSheet save={save} sentence="Not kept." />;
    const view = render(around(client, sheet));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    whileOpen?.resolve(null);
    await screen.findByText('Not kept.');
    view.rerender(around(client, null));
    await flushTasks();
    expect(readAlerts()).toEqual([]);

    view.rerender(around(client, sheet));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    view.rerender(around(client, null));
    onceGone?.resolve(null);
    expect(await screen.findByText(WRITE_FAILED)).toBeTruthy();
  });

  it('tells a refusal that a second change of the same sheet took the place of', async () => {
    const first = deferred<unknown>();
    const answers = [first.promise.then(refuseRead), new Promise(() => undefined)];
    const save = (): Promise<unknown> => answers.shift() ?? Promise.resolve();
    render(around(client, <SaveSheet save={save} sentence="Not kept." />));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(answers).toHaveLength(0));
    first.resolve(null);
    expect(await screen.findByText(WRITE_FAILED)).toBeTruthy();
  });

  it('is said once while a scene has its own notice, and by the page again after it', async () => {
    const scene = (
      <>
        <FailureNotice place="in-scene" />
        <SongsScreen read={refuseRead} />
      </>
    );
    const view = render(around(client, scene));
    await screen.findByText(READ_FAILED);
    expect(readAlerts()).toEqual([READ_FAILED]);
    expect(screen.getByRole('alert').closest('.pinned')).toBeNull();
    view.rerender(around(client, <SongsScreen read={refuseRead} />));
    await waitFor(() => expect(screen.getByRole('alert').closest('.pinned')).not.toBeNull());
    expect(readAlerts()).toEqual([READ_FAILED]);
  });

  it('stands above the sheets of its scene, and keeps its room in that scene alone', async () => {
    const scene = (
      <dialog open aria-label="Stage">
        <FailureNotice place="in-scene" />
        <SongsScreen read={refuseRead} />
      </dialog>
    );
    render(around(client, scene));
    const alert = await screen.findByText(READ_FAILED);
    expect(alert.closest('[data-failure-notice]')?.classList.contains('z-55')).toBe(true);
    expect(heightKeptBy(screen.getByRole('dialog', { name: 'Stage' }))).toBe('0px');
    expect(heightKeptBy(document.documentElement)).toBe('');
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

describe('FailureNotice in a page of an older version', () => {
  afterEach(cleanup);

  it('reloads in place of blaming the connection in a page of an older version', async () => {
    await i18next.changeLanguage('en');
    const reload = vi.spyOn(recovery, 'reload').mockReturnValue(undefined);
    const readAgain = vi.fn<() => Promise<unknown>>(refuseRead);
    render(around(createIsolatedQueryClient(), <SongsScreen read={readAgain} />));
    expect(await screen.findByText(READ_FAILED)).toBeTruthy();

    act(noteNewVersion);
    expect(readAlerts()).toEqual(['A new version is out.']);
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(reload).toHaveBeenCalledOnce();
    expect(readAgain).toHaveBeenCalledOnce();
  });
});
