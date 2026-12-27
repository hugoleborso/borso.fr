// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushTasks,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { songKeys } from '../../lib/queries/songs.queries';
import { SongEditPage } from './SongEditPage';

const SONG = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Get Lucky',
  artist: 'Daft Punk',
  status: 'rehearsed',
  origin: 'cover',
  album: null,
  durationSeconds: null,
  deezerAlbumId: null,
  deezerTrackId: '67238735',
  spotifyTrackId: null,
  spotifyCheckedAt: null,
  tonalityStart: 'F#m',
  tonalityEnd: null,
  baseEnergy: null,
  tags: [],
  isrcs: [],
  charts: [{ kind: 'chordpro', text: '[F#m]Like the legend', instrumentIds: [], label: null }],
  links: [],
  sourceTracks: [],
  defaultLineup: {},
  structureNotes: '',
  gimmickNotes: '',
  notes: 'Count in four.',
  createdAt: '2026-10-01T00:00:00.000Z',
};

// @FollowsBlueprint test-component-render
describe('the edit page of a song', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  async function open() {
    const client = createIsolatedQueryClient();
    const held: { songs: readonly unknown[] } = { songs: [SONG] };
    const fetchStub = stubFetch((request) => {
      const isSongsRead =
        request.method === 'GET' && new URL(request.url).pathname === '/api/songs';
      const answer = isSongsRead
        ? jsonResponse({ songs: held.songs })
        : new Response(null, { status: 404 });
      return Promise.resolve(answer);
    });
    stub = fetchStub;
    render(
      <BandProvider isSendingChanges client={client}>
        <MemoryRouter initialEntries={[`/catalog/${SONG.id}/edit`]}>
          <Routes>
            <Route path="/catalog/:songId" element={<p>Song page</p>} />
            <Route path="/catalog/:songId/edit" element={<SongEditPage />} />
          </Routes>
        </MemoryRouter>
      </BandProvider>,
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Artist')).toHaveProperty('value', 'Daft Punk'),
    );
    return { client, held, fetchStub };
  }

  it('names the song once, as the way back, under a heading that says what the page does', async () => {
    await open();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Edit');
    expect(screen.getAllByText('Get Lucky')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Get Lucky/u }).getAttribute('href')).toBe(
      `/catalog/${SONG.id}`,
    );
  });

  it('names in a save only what the member typed, with what the form showed, though another member changed the song under it', async () => {
    const { client, held, fetchStub } = await open();
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Lucky' } });
    held.songs = [{ ...SONG, title: 'Get Lucky (live)', artist: 'Daft Punk and Pharrell' }];
    await act(async () => await client.invalidateQueries({ queryKey: songKeys.all }));
    await flushTasks();

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(fetchStub.calls.some(({ method }) => method === 'PUT')).toBe(true));
    const sent = fetchStub.calls.find(({ method }) => method === 'PUT');
    expect(await screen.findByText('Song page')).toBeTruthy();
    expect(await sent?.clone().json()).toEqual({ title: 'Lucky', seen: { title: 'Get Lucky' } });
  });
});
