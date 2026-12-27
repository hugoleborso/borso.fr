// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { stubBand, whenBandStarted } from '../../lib/band/band-start.test-utils';
import { readBandRefusals } from '../../lib/band/told-refusals.store';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushTasks,
  jsonResponse,
} from '../../lib/queries/queries.test-utils';
import { useSongsList, useUpdateSong } from '../../lib/queries/songs.queries';
import { useUpdateTask } from '../../lib/queries/tasks.queries';
import { FailureSentence } from '../molecules/FailureSentence';
import { Sheet } from '../molecules/Sheet';
import { FailureNotice } from './FailureNotice';

const TASKS = ['task-1', 'task-2'].map((id) => ({
  id,
  title: 'Old title',
  notes: '',
  status: 'todo',
  assigneeId: null,
  songId: null,
  sessionId: null,
  dueDate: null,
}));
const REFUSED = 'The server refused a change.';
const TRACKS = ['1', '2'].map((deezerTrackId) => ({
  deezerTrackId,
  deezerAlbumId: null,
  title: `Track ${deezerTrackId}`,
  artist: 'Volt',
  durationSeconds: 200,
  isrcs: [],
  spotifyTrackId: null,
  spotifyCheckedAt: null,
}));
const SONG = {
  id: 'song-1',
  title: 'Naima',
  artist: 'Volt',
  status: 'idea',
  notes: '',
  defaultLineup: {},
  sourceTracks: TRACKS,
  createdAt: '2026-10-01T00:00:00.000Z',
};

interface RenameFormProps {
  readonly title: string;
  readonly sentence?: string;
}

function RenameForm({ title, sentence }: RenameFormProps): JSX.Element {
  const rename = useUpdateTask();
  return (
    <>
      <input
        aria-label={title}
        type="button"
        onClick={() => rename.mutate({ id: 'task-1', title, seen: 'as-shown' })}
      />
      <input
        aria-label={`${title} 2`}
        type="button"
        onClick={() => rename.mutate({ id: 'task-2', title, seen: 'as-shown' })}
      />
      {rename.error === null || sentence === undefined ? null : (
        <FailureSentence error={rename.error}>{sentence}</FailureSentence>
      )}
    </>
  );
}

function ArtistForm(): JSX.Element {
  const { mutate } = useUpdateSong();
  const isRead = useSongsList().data !== undefined;
  if (!isRead) return <p>Reading</p>;
  return (
    <button type="button" onClick={() => mutate({ id: 'song-1', artist: 'Ohm', seen: 'as-shown' })}>
      Ohm
    </button>
  );
}

function SourceTracksForm(): JSX.Element {
  const { mutate } = useUpdateSong();
  const isRead = useSongsList().data !== undefined;
  if (!isRead) return <p>Reading</p>;
  return (
    <button
      type="button"
      onClick={() => mutate({ id: 'song-1', sourceTracks: TRACKS.toReversed(), seen: 'as-shown' })}
    >
      Reorder
    </button>
  );
}

async function show(screenShown: ReactNode) {
  const client = createIsolatedQueryClient();
  const around = (shown: ReactNode): JSX.Element => (
    <BandProvider isSendingChanges client={client}>
      <FailureNotice />
      {shown}
    </BandProvider>
  );
  const view = render(around(screenShown));
  await whenBandStarted();
  return { replaceBy: (next: ReactNode) => view.rerender(around(next)) };
}

function readUnfolded(): string {
  press('Show');
  return document.querySelector('[data-failure-notice]')?.textContent ?? '';
}

function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

// @FollowsBlueprint test-component-render
describe('the refused changes in the failure notice', () => {
  let stub: FetchStub;
  let status = 400;

  beforeEach(() => {
    status = 400;
    stub = stubBand({ '/api/tasks': { tasks: TASKS }, '/api/songs': { songs: [SONG] } }, () =>
      Promise.resolve(jsonResponse({ error: 'refused' }, status)),
    );
  });

  afterEach(() => {
    cleanup();
    stub.restore();
  });

  it('names a refused change and shows what was typed, over an open sheet, once', async () => {
    await show(
      <Sheet title="Edit" label="Edit" onClose={() => undefined}>
        <RenameForm title="Strings" />
      </Sheet>,
    );
    press('Strings');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(REFUSED);
    expect(alert.textContent).toContain('Tasks');
    expect(alert.closest('[data-failure-notice]')?.classList.contains('z-55')).toBe(true);
    expect(screen.getAllByRole('alert')).toHaveLength(1);

    expect(readUnfolded()).toContain('Strings');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    press('Drop this change');
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('names the song and shows what was typed when the later of two changes is refused', async () => {
    status = 409;
    await show(<ArtistForm />);
    await screen.findByRole('button', { name: 'Ohm' });
    press('Ohm');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(`${REFUSED} Songs · Naima`);
    expect(readUnfolded()).toContain('Ohm');
    const write = stub.calls.find((request) => request.method === 'PUT');
    expect(await write?.json()).toEqual({ artist: 'Ohm', seen: { artist: 'Volt' } });
  });

  it('names the song when a change of its source tracks is refused, with no words of its own', async () => {
    status = 409;
    await show(<SourceTracksForm />);
    await screen.findByRole('button', { name: 'Reorder' });
    press('Reorder');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(`${REFUSED} Songs · Naima`);
    const write = stub.calls.find((request) => request.method === 'PUT');
    expect(await write?.json()).toMatchObject({ sourceTracksSeen: ['1', '2'] });
    expect(screen.getByRole('button', { name: 'Drop this change' })).toBeTruthy();
  });

  it('keeps the words of a form that closed before the answer', async () => {
    const view = await show(<RenameForm title="Strings" sentence="Not saved." />);
    press('Strings');
    view.replaceBy(null);
    await screen.findByRole('alert');
    expect(readUnfolded()).toContain('Strings');
  });

  it('leaves a refusal to the form that says it, with no flash, and tells its words once it closes', async () => {
    const shown: string[] = [];
    const watch = new MutationObserver(() => shown.push(document.body.textContent));
    const view = await show(<RenameForm title="Strings" sentence="Not saved." />);
    watch.observe(document.body, { childList: true, subtree: true });
    press('Strings');
    await screen.findByText('Not saved.');
    await waitFor(() => expect(readBandRefusals()).toHaveLength(1));
    await flushTasks();
    watch.disconnect();
    expect(shown.some((text) => text.includes('Not saved.'))).toBe(true);
    expect(shown.filter((text) => text.includes(REFUSED))).toEqual([]);

    view.replaceBy(null);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(REFUSED);
    expect(readUnfolded()).toContain('Strings');
    expect(readBandRefusals()).toHaveLength(1);
  });

  it('drops the sentence once the same change goes through', async () => {
    await show(<RenameForm title="Strings" />);
    press('Strings');
    await screen.findByRole('alert');
    status = 200;
    press('Strings');
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('says as much whatever was typed, and shows the whole text on demand', async () => {
    const typed = 'A very long text. '.repeat(20).trim();
    await show(<RenameForm title={typed} />);
    press(typed);
    expect((await screen.findByRole('alert')).textContent).toBe(`${REFUSED} Tasks`);
    const unfolded = readUnfolded();
    expect(unfolded).toContain(typed);
    expect(unfolded.split(REFUSED)).toHaveLength(2);
    expect(unfolded.split('Tasks')).toHaveLength(2);
  });

  it('folds several refusals into one line until the member asks for them', async () => {
    await show(<RenameForm title="Strings" />);
    press('Strings');
    press('Strings 2');
    expect(await screen.findByText('2 changes were not saved.')).toBeTruthy();
    expect(screen.queryByText(REFUSED)).toBeNull();
    press('Show');
    expect(screen.queryByText(REFUSED)).toBeNull();
    expect(screen.getAllByText('Tasks')).toHaveLength(2);
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Drop this change' })[0]!);
    });
    await waitFor(() => expect(screen.getAllByText('Tasks')).toHaveLength(1));
    expect(screen.getByRole('alert').textContent).toBe(REFUSED);
  });
});
