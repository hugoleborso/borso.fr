// @vitest-environment jsdom
import { SONG_TEXT_FIELD_MAX_LENGTH } from '@domain/input-limits.core';
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { buildAddSongPath } from './add-song.core';
import { AddSongPage } from './AddSongPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { whenBandStarted } from '../../lib/band/band-start.test-utils';

const HIT = {
  deezerTrackId: '67238735',
  title: 'Get Lucky',
  artist: 'Daft Punk',
  album: 'Random Access Memories',
  deezerAlbumId: '6575789',
  durationSeconds: 369,
  durationLabel: '6:09',
  titleVersion: null,
  isrcs: ['USQX91300108'],
  popularity: 1,
  isExplicit: false,
};

function answerSongsApi(request: Request): Response {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/songs/search') return jsonResponse({ hits: [HIT] });
  if (pathname === '/api/songs' && request.method === 'POST') {
    return jsonResponse({ song: { id: 'song-new', title: HIT.title } }, 201);
  }
  if (pathname === '/api/songs') return jsonResponse({ songs: [] });
  return new Response(null, { status: 404 });
}

async function renderPage(title = 'get luck'): Promise<void> {
  render(
    <BandProvider isSendingChanges client={createIsolatedQueryClient()}>
      <FailureNotice />
      <MemoryRouter initialEntries={[buildAddSongPath(title)]}>
        <Routes>
          <Route path="/catalog/add" element={<AddSongPage />} />
          <Route path="/catalog/:songId" element={<p>Song page</p>} />
        </Routes>
      </MemoryRouter>
    </BandProvider>,
  );
  await whenBandStarted();
}

// @FollowsBlueprint test-component-render
describe('the Add a song page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch((request) => Promise.resolve(answerSongsApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('is a page of its own, titled Add a song, leading back to the songs', async () => {
    await renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Add a song' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Songs' }).getAttribute('href')).toBe('/catalog');
    expect(document.querySelector('dialog')).toBeNull();
  });

  it('lists the music service results right under the title and the artist, before the status', async () => {
    await renderPage();
    const serviceTrackRow = await screen.findByRole('button', { name: /Get Lucky/ });
    const status = screen.getByRole('group', { name: 'Status' });
    const title = screen.getByLabelText('Title');
    expect(
      title.compareDocumentPosition(serviceTrackRow) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      serviceTrackRow.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('starts on the title, focused, carrying what was searched', async () => {
    await renderPage();
    const title = screen.getByLabelText('Title');
    expect(title).toHaveProperty('value', 'get luck');
    expect(document.activeElement).toBe(title);
  });

  it("fills title and artist from the music service's result and creates the song with its cover", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Get Lucky/ }));

    expect(screen.getByLabelText('Title')).toHaveProperty('value', 'Get Lucky');
    expect(screen.getByLabelText('Artist')).toHaveProperty('value', 'Daft Punk');

    fireEvent.click(screen.getByRole('button', { name: 'Add a song' }));

    expect(await screen.findByText('Song page')).toBeTruthy();
    const creation = stub?.calls.find((request) => request.method === 'POST');
    await waitFor(async () => {
      expect(await creation?.clone().json()).toMatchObject({
        title: 'Get Lucky',
        artist: 'Daft Punk',
        status: 'idea',
        deezerAlbumId: '6575789',
      });
    });
  });

  it('creates a mashup from the tracks picked, with no Deezer track of its own', async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Get Lucky/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'get luck' } });
    fireEvent.click(await screen.findByRole('button', { name: /Get Lucky/ }, { timeout: 4_000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('heading', { name: 'On Deezer' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add a song' }));

    expect(await screen.findByText('Song page')).toBeTruthy();
    const creation = stub?.calls.find((request) => request.method === 'POST');
    await waitFor(async () => {
      const saved: unknown = await creation?.clone().json();
      expect(saved).toMatchObject({
        id: expect.any(String),
        title: 'Get Lucky',
        artist: 'Daft Punk',
        status: 'idea',
        durationSeconds: 369,
        deezerTrackId: null,
        deezerAlbumId: null,
        album: null,
        isrcs: [],
      });
      expect(saved).toHaveProperty('sourceTracks', [
        {
          deezerTrackId: '67238735',
          deezerAlbumId: '6575789',
          title: 'Get Lucky',
          artist: 'Daft Punk',
          durationSeconds: 369,
          isrcs: ['USQX91300108'],
        },
      ]);
    });
  });

  it('says the title is missing beside the disabled button, until one is typed', async () => {
    await renderPage();
    const add = screen.getByRole('button', { name: 'Add a song' });
    expect(screen.queryByText('Give the song a title.')).toBeNull();

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: ' ' } });
    expect(screen.getByRole('status').textContent).toBe('Give the song a title.');
    expect(add).toHaveProperty('disabled', true);

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'One More Time' } });
    expect(screen.queryByText('Give the song a title.')).toBeNull();
    expect(add).toHaveProperty('disabled', false);
  });

  it('says a refused creation in a sentence', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.method === 'POST'
          ? jsonResponse({ error: 'refused' }, 400)
          : answerSongsApi(request),
      ),
    );
    await renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Get Lucky/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add a song' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The server refused a change. Songs · Get Lucky',
    );
  });

  it('asks once, for the whole title, when the typing stops', async () => {
    await renderPage('');
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'get' } });
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'get lucky' } });
    expect(await screen.findByRole('button', { name: /Get Lucky/ })).toBeTruthy();
    const searches = stub?.calls.filter(({ url }) => url.includes('/api/songs/search'));
    expect(searches?.map(({ url }) => new URL(url).search)).toEqual(['?q=get+lucky']);
  });

  it('starts on no more letters than a title may have, however long the search was', async () => {
    await renderPage('a'.repeat(SONG_TEXT_FIELD_MAX_LENGTH + 1));
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveProperty(
      'value',
      'a'.repeat(SONG_TEXT_FIELD_MAX_LENGTH),
    );
  });
});
