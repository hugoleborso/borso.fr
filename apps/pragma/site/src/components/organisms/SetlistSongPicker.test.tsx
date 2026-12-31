// @vitest-environment jsdom
import { SONG_TEXT_FIELD_MAX_LENGTH } from '@domain/input-limits.core';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render as renderAlone, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { reportSetlistBatchAddFailed } from '../../observability/error-reporting.adapter';
import { recordProductEvent } from '../../observability/product-event.adapter';
import * as band from '../../lib/band/band.setup';
import { RefusedChangeError } from '../../lib/band/change-runner.setup';
import { buildRefusedChange } from '../../lib/band/refused-changes.test-utils';
import { createIsolatedQueryClient, deferred } from '../../lib/queries/queries.test-utils';
import { SetlistSongPicker, type SetlistSongPickerProps } from './SetlistSongPicker';

const batch = vi.hoisted(() => ({
  mutateAsync: vi.fn<(variables: unknown) => Promise<unknown>>(() => Promise.resolve()),
}));

vi.mock('../../lib/queries/setlist-entries.queries', async () => {
  const { selectSendsOf } = await import('@borso/shared/query-cache/row-mutation');
  return {
    useAddSetlistEntries: () => ({
      mutateAsync: batch.mutateAsync,
      sends: selectSendsOf(['no-send']),
    }),
  };
});

const songSearch = vi.hoisted(() => ({
  useSongSearch: vi.fn<(title: string) => { data: undefined; error: null }>(() => ({
    data: undefined,
    error: null,
  })),
}));

const songCreation = vi.hoisted(() => ({
  mutateAsync: vi.fn<(input: object) => Promise<unknown>>(() => Promise.resolve()),
}));

vi.mock('../../lib/queries/songs.queries', () => ({
  useCreateSong: () => ({ mutateAsync: songCreation.mutateAsync }),
  useSongSearch: songSearch.useSongSearch,
}));

vi.mock('../../lib/queries/setlists.queries', () => ({
  useSetlistsList: () => ({
    data: {
      setlists: [
        {
          id: 'summer',
          name: 'Summer set',
          status: 'locked',
          songCount: 3,
          songIds: ['dreams', 'hey-ya', 'jolene'],
          sessionIds: [],
        },
        {
          id: 'wedding',
          name: 'Wedding',
          status: 'locked',
          songCount: 1,
          songIds: ['jolene'],
          sessionIds: [],
        },
      ],
    },
  }),
}));

vi.mock('../../lib/queries/sessions.queries', () => ({
  useSessionsList: () => ({ data: undefined }),
}));

vi.mock('../../observability/error-reporting.adapter', () => ({
  reportSetlistBatchAddFailed: vi.fn(),
}));

vi.mock('../../observability/product-event.adapter', () => ({
  recordProductEvent: vi.fn(),
}));

const SEARCH_PAUSE_MS = 400;

function buildProps(overrides: Partial<SetlistSongPickerProps> = {}): SetlistSongPickerProps {
  return {
    open: true,
    setlistId: `setlist-${crypto.randomUUID()}`,
    setlistName: 'Set principal',
    areSongsRead: true,
    songs: [
      {
        id: 'dreams',
        title: 'Dreams',
        sourceTracks: [],
        artist: 'Fleetwood Mac',
        status: 'rehearsed',
        deezerAlbumId: null,
      },
      {
        id: 'jolene',
        title: 'Jolene',
        sourceTracks: [],
        artist: 'Dolly Parton',
        status: 'idea',
        deezerAlbumId: null,
      },
      {
        id: 'hey-ya',
        title: 'Hey Ya!',
        sourceTracks: [],
        artist: 'OutKast',
        status: 'rehearsed',
        deezerAlbumId: null,
      },
    ],
    setlistSongIds: ['hey-ya'],
    onClose: () => undefined,
    ...overrides,
  };
}

function render(picker: JSX.Element) {
  const client = createIsolatedQueryClient();
  return renderAlone(<QueryClientProvider client={client}>{picker}</QueryClientProvider>);
}

function checkbox(title: string): HTMLElement {
  return screen.getByRole('checkbox', { name: new RegExp(`^${title}`) });
}

// @FollowsBlueprint test-component-render
describe('the Add songs sheet', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('opens with the focus in the search, on the songs not in the setlist yet', () => {
    render(<SetlistSongPicker {...buildProps()} />);
    expect(document.activeElement).toBe(screen.getByRole('searchbox'));
    expect(screen.queryByRole('checkbox', { name: /^Hey Ya!/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add songs' }).hasAttribute('disabled')).toBe(true);
  });

  it('numbers the picks in order, unpicks on a second tap and writes nothing before Add', () => {
    render(<SetlistSongPicker {...buildProps()} />);
    fireEvent.click(checkbox('Jolene'));
    fireEvent.click(checkbox('Dreams'));
    expect(checkbox('Jolene').textContent).toContain('1');
    expect(checkbox('Dreams').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(checkbox('Jolene'));
    expect(checkbox('Jolene').getAttribute('aria-checked')).toBe('false');
    expect(batch.mutateAsync).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Add 1 song' }));
    expect(batch.mutateAsync).toHaveBeenCalledWith({
      setlistId: expect.stringMatching(/^setlist-/),
      id: expect.any(String),
      songIds: ['dreams'],
    });
  });

  it('counts and sends only the picks still in the list once a picked song is deleted', () => {
    const props = buildProps();
    const { rerender } = render(<SetlistSongPicker {...props} />);
    fireEvent.click(checkbox('Jolene'));
    fireEvent.click(checkbox('Dreams'));
    const songs = props.songs.filter(({ id }) => id !== 'jolene');
    rerender(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <SetlistSongPicker {...props} songs={songs} />
      </QueryClientProvider>,
    );
    expect(checkbox('Dreams').getAttribute('aria-checked')).toBe('true');
    expect(checkbox('Dreams').textContent).toContain('1');
    fireEvent.click(screen.getByRole('button', { name: 'Add 1 song' }));
    expect(batch.mutateAsync).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ songIds: ['dreams'] }),
    );
  });

  it('keeps the picks while the songs are unread', () => {
    const props = buildProps();
    const first = render(<SetlistSongPicker {...props} />);
    fireEvent.click(checkbox('Jolene'));
    first.unmount();
    render(<SetlistSongPicker {...props} songs={[]} areSongsRead={false} />);
    expect(screen.getByRole('button', { name: 'Add 1 song' })).toBeTruthy();
  });

  it('empties the search after a pick, so the next title is typed straight away', () => {
    render(<SetlistSongPicker {...buildProps()} />);
    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'jol' } });
    fireEvent.click(checkbox('Jolene'));
    expect(screen.getByRole<HTMLInputElement>('searchbox').value).toBe('');
    expect(checkbox('Jolene').getAttribute('aria-checked')).toBe('true');
    expect(checkbox('Dreams')).toBeTruthy();
  });

  it('dims a song already in the setlist under another filter, and it cannot be picked', () => {
    render(<SetlistSongPicker {...buildProps()} />);
    fireEvent.click(screen.getByRole('button', { name: /^Filter: / }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rehearsed' }));
    const alreadyIn = screen.getByRole('checkbox', { name: /Already in this setlist · 01/ });
    expect(alreadyIn.hasAttribute('disabled')).toBe(true);
  });

  it('keeps the sheet open with the picks when the add fails', async () => {
    batch.mutateAsync.mockRejectedValueOnce(new Error('add 404'));
    const onClose = vi.fn();
    const props = buildProps({ onClose });
    render(<SetlistSongPicker {...props} />);
    fireEvent.click(checkbox('Jolene'));
    fireEvent.click(screen.getByRole('button', { name: 'Add 1 song' }));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(onClose).not.toHaveBeenCalled();
    expect(reportSetlistBatchAddFailed).toHaveBeenCalledWith(props.setlistId);
    expect(checkbox('Jolene').getAttribute('aria-checked')).toBe('true');
  });

  it('sends the same batch again under the same id after a failure', async () => {
    batch.mutateAsync.mockRejectedValueOnce(new Error('add 404'));
    render(<SetlistSongPicker {...buildProps()} />);
    fireEvent.click(checkbox('Jolene'));
    fireEvent.click(screen.getByRole('button', { name: 'Add 1 song' }));
    await act(() => vi.advanceTimersByTimeAsync(0));
    fireEvent.click(screen.getByRole('button', { name: 'Add 1 song' }));
    const [first, second] = batch.mutateAsync.mock.calls.map(([variables]) => variables);
    expect(second).toEqual(first);
  });

  it('closes once the songs are added and counts how many one tap added', async () => {
    const onClose = vi.fn();
    render(<SetlistSongPicker {...buildProps({ onClose })} />);
    fireEvent.click(checkbox('Jolene'));
    fireEvent.click(checkbox('Dreams'));
    fireEvent.click(screen.getByRole('button', { name: 'Add 2 songs' }));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(onClose).toHaveBeenCalledOnce();
    expect(recordProductEvent).toHaveBeenCalledExactlyOnceWith('setlist_songs_added', { count: 2 });
  });

  it('offers the typed title as a new idea when no song of the catalogue matches it', () => {
    render(<SetlistSongPicker {...buildProps()} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Psycho Chicken' } });
    expect(screen.getByRole('button', { name: /New song as an idea/ })).toBeTruthy();
  });

  it('ticks the song it created even when the sheet was closed before the answer', async () => {
    const creation = deferred<undefined>();
    let createdId = '';
    songCreation.mutateAsync.mockImplementationOnce((input) => {
      createdId = String(Reflect.get(input, 'id'));
      return creation.promise;
    });
    const props = buildProps();
    render(<SetlistSongPicker {...props} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Psycho Chicken' } });
    fireEvent.click(screen.getByRole('button', { name: /New song as an idea/ }));
    cleanup();
    await act(async () => {
      creation.resolve(undefined);
      await creation.promise;
    });
    const created = {
      id: createdId,
      title: 'Psycho Chicken',
      sourceTracks: [],
      artist: 'The Fools',
      status: 'idea',
      deezerAlbumId: null,
    } as const;
    render(<SetlistSongPicker {...props} songs={[...props.songs, created]} />);
    expect(checkbox('Psycho Chicken').getAttribute('aria-checked')).toBe('true');
  });

  it('drops the refusal of a track the catalogue holds, and ticks the song that holds it', async () => {
    const dismiss = vi.spyOn(band, 'dismissBandRefusal');
    const taken = { error: 'deezer-track-taken', songId: 'jolene', songTitle: 'Jolene' };
    songCreation.mutateAsync.mockRejectedValueOnce(
      new RefusedChangeError(buildRefusedChange({ status: 409, body: taken }), false),
    );
    render(<SetlistSongPicker {...buildProps()} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Psycho Chicken' } });
    fireEvent.click(screen.getByRole('button', { name: /New song as an idea/ }));
    await act(async () => await vi.advanceTimersByTimeAsync(0));
    expect(dismiss).toHaveBeenCalledExactlyOnceWith('key-1');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });
    expect(checkbox('Jolene').getAttribute('aria-checked')).toBe('true');
    dismiss.mockRestore();
  });

  it('picks the songs of ticked setlists, and adds only those left ticked', () => {
    render(<SetlistSongPicker {...buildProps()} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Setlists' }));
    fireEvent.click(checkbox('Summer set'));
    fireEvent.click(checkbox('Wedding'));
    expect(screen.queryByRole('checkbox', { name: /^Hey Ya!/ })).toBeNull();
    fireEvent.click(checkbox('Dreams'));
    fireEvent.click(screen.getByRole('button', { name: 'Add 1 song' }));
    expect(batch.mutateAsync).toHaveBeenCalledWith({
      setlistId: expect.stringMatching(/^setlist-/),
      id: expect.any(String),
      songIds: ['jolene'],
    });
  });

  it('unpicks the songs of a setlist once it is unticked', () => {
    render(<SetlistSongPicker {...buildProps()} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Setlists' }));
    fireEvent.click(checkbox('Summer set'));
    expect(screen.getByRole('button', { name: 'Add 2 songs' })).toBeDefined();
    fireEvent.click(checkbox('Summer set'));
    expect(screen.queryByRole('checkbox', { name: /^Dreams/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add songs' }).hasAttribute('disabled')).toBe(true);
  });

  it('searches the music service for a typed title once the typing pauses', () => {
    vi.useFakeTimers();
    try {
      render(<SetlistSongPicker {...buildProps()} />);
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Psycho Chicken' } });
      expect(songSearch.useSongSearch).toHaveBeenLastCalledWith('');
      act(() => {
        vi.advanceTimersByTime(SEARCH_PAUSE_MS);
      });
      expect(songSearch.useSongSearch).toHaveBeenLastCalledWith('Psycho Chicken');
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the search of the typed title when another tab was opened before it started', () => {
    render(<SetlistSongPicker {...buildProps()} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Psycho Chicken' } });
    const [catalogueTab, setlistsTab] = screen.getAllByRole('tab');
    if (catalogueTab === undefined || setlistsTab === undefined) throw new Error('two tabs');
    fireEvent.click(setlistsTab);
    act(() => {
      vi.advanceTimersByTime(SEARCH_PAUSE_MS);
    });
    expect(songSearch.useSongSearch).toHaveBeenLastCalledWith('');
    fireEvent.click(catalogueTab);
    expect(screen.getByRole('searchbox')).toHaveProperty('value', 'Psycho Chicken');
    expect(songSearch.useSongSearch).toHaveBeenLastCalledWith('Psycho Chicken');
  });

  it('takes no title longer than a song may have, since the typed title can become one', () => {
    render(<SetlistSongPicker {...buildProps()} />);
    expect(screen.getByRole('searchbox')).toHaveProperty('maxLength', SONG_TEXT_FIELD_MAX_LENGTH);
  });
});
