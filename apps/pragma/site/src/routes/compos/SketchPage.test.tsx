// @vitest-environment jsdom
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { onlineManager } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
} from '../../lib/queries/queries.test-utils';
import { SketchPage } from './SketchPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { listWrites, seedBandList, stubBand } from '../../lib/band/band-start.test-utils';
import { bandListKey } from '../../lib/band/band-lists.core';

const COMPOSITION_ID = '11111111-1111-4111-8111-111111111111';
const SONG_ID = '22222222-2222-4222-8222-222222222222';
const REFUSED_STATUS = 422;
const SIGNED_IN = { memberId: 'member-1', firstName: 'Ada', calendarFeeds: [] };

function compositionWith(songId: string | null) {
  return {
    id: COMPOSITION_ID,
    title: 'Avignon Nice',
    songId,
    createdAt: '2026-11-13T10:00:00.000Z',
  };
}

const LANE = { id: 'lane-1', compositionId: COMPOSITION_ID, name: 'Voice', position: 0 };
const CLIP = { id: 'clip-1', laneId: LANE.id, inspirationId: 'unread', offsetSeconds: 0 };

function listsWith(songId: string | null) {
  return {
    '/api/compositions': { compositions: [compositionWith(songId)] },
    '/api/me': SIGNED_IN,
  };
}

async function refuse(): Promise<Response> {
  return jsonResponse({ error: 'refused' }, REFUSED_STATUS);
}

function drawSketchPage(
  queryClient: ReturnType<typeof createIsolatedQueryClient>,
  isOpen: boolean,
): JSX.Element {
  return (
    <BandProvider isSendingChanges client={queryClient}>
      <FailureNotice />
      {isOpen ? (
        <MemoryRouter initialEntries={[`/compos/${COMPOSITION_ID}/sketch`]}>
          <Routes>
            <Route path="/compos/:compositionId/sketch" element={<SketchPage />} />
          </Routes>
        </MemoryRouter>
      ) : null}
    </BandProvider>
  );
}

function renderSketchPageToLeave(): { readonly leave: () => void } {
  const queryClient = createIsolatedQueryClient();
  const { rerender } = render(drawSketchPage(queryClient, true));
  return { leave: () => rerender(drawSketchPage(queryClient, false)) };
}

function renderSketchPage(
  queryClient = createIsolatedQueryClient(),
): ReturnType<typeof createIsolatedQueryClient> {
  render(drawSketchPage(queryClient, true));
  return queryClient;
}

class SilentPlayer {
  destroy(): void {
    return undefined;
  }
}

// @FollowsBlueprint test-component-render
describe('the sketch page', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('offers to add the composition to the catalogue while no song links it, as after its song is deleted', async () => {
    stub = stubBand(listsWith(null), refuse);
    renderSketchPage();

    expect(await screen.findByRole('button', { name: 'Add to catalogue' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Open the song' })).toBeNull();
    expect(screen.queryByText('In the catalogue')).toBeNull();
  });

  it('opens the catalogue song instead once a song links the composition', async () => {
    stub = stubBand(listsWith(SONG_ID));
    renderSketchPage();

    const songLink = await screen.findByRole('link', { name: 'Open the song' });
    expect(songLink.getAttribute('href')).toBe(`/catalog/${SONG_ID}`);
    expect(screen.queryByRole('button', { name: 'Add to catalogue' })).toBeNull();
    expect(screen.getByText('In the catalogue')).toBeTruthy();
  });

  it('says the composition was not added when the catalogue write fails, and lets the member try again', async () => {
    stub = stubBand(listsWith(null), refuse);
    renderSketchPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add to catalogue' }));

    expect((await screen.findByRole('alert')).textContent).toContain(
      'The server refused a change.',
    );
    expect(screen.getByRole('button', { name: 'Add to catalogue' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it("opens the song once another member's catalogue links the composition, after a failed add", async () => {
    const lists: Record<string, object> = listsWith(null);
    stub = stubBand(lists, refuse);
    const queryClient = renderSketchPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add to catalogue' }));
    await screen.findByRole('alert');

    Object.assign(lists, listsWith(SONG_ID));
    await queryClient.invalidateQueries({ queryKey: bandListKey('compositions') });

    const songLink = await screen.findByRole('link', { name: 'Open the song' });
    expect(songLink.getAttribute('href')).toBe(`/catalog/${SONG_ID}`);
  });

  it('opens the song it adds to the catalogue before the server answers', async () => {
    const answer = deferred<Response>();
    stub = stubBand(listsWith(null), async () => await answer.promise);
    renderSketchPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add to catalogue' }));

    const songLink = await screen.findByRole('link', { name: 'Open the song' });
    await waitFor(() => expect(stub === null ? [] : listWrites(stub)).toHaveLength(1));
    const sent = stub.calls.find((request) => request.method === 'POST');
    const body: unknown = await sent?.clone().json();
    expect(body).toEqual({ songId: songLink.getAttribute('href')?.replace('/catalog/', '') });
  });

  it('places a new inspiration on its lane even when the member leaves before the server answers', async () => {
    HTMLDialogElement.prototype.showModal = () => undefined;
    vi.stubGlobal('YT', { Player: SilentPlayer });
    const creation = deferred<Response>();
    stub = stubBand(
      { ...listsWith(null), '/api/sketches/lanes': { lanes: [LANE] } },
      async (request) =>
        request.url.endsWith('/api/inspirations') ? await creation.promise : jsonResponse({}, 201),
    );
    const { leave } = renderSketchPageToLeave();
    fireEvent.click(await screen.findByRole('button', { name: 'Add a clip to Voice' }));
    fireEvent.click(await screen.findByRole('button', { name: 'New inspiration' }));
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Naima' } });
    fireEvent.change(screen.getByLabelText('YouTube link'), {
      target: { value: 'https://youtu.be/dQw4w9WgXcQ' },
    });
    fireEvent.change(screen.getByLabelText(/^End/), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(stub === null ? [] : listWrites(stub)).toHaveLength(1));
    leave();
    creation.resolve(jsonResponse({}, 201));
    await waitFor(() =>
      expect(stub === null ? [] : listWrites(stub)).toEqual([
        'POST /api/inspirations',
        `POST /api/sketches/${COMPOSITION_ID}/clips`,
      ]),
    );
    vi.unstubAllGlobals();
  });

  describe('with no network', () => {
    beforeEach(() => onlineManager.setOnline(false));
    afterEach(() => onlineManager.setOnline(true));

    it('opens a composition it holds, and says that the library of its clips could not be loaded', async () => {
      const queryClient = createIsolatedQueryClient();
      seedBandList(queryClient, 'compositions', [compositionWith(null)]);
      seedBandList(queryClient, 'sketchLanes', [LANE]);
      seedBandList(queryClient, 'sketchClips', [CLIP]);
      renderSketchPage(queryClient);
      expect(await screen.findByRole('heading', { name: 'Avignon Nice' })).toBeTruthy();
      expect((await screen.findByRole('alert')).textContent).toBe(
        'The latest data could not be loaded. Check the connection.',
      );
    });

    it('says the page could not be loaded, not that the composition is gone', async () => {
      renderSketchPage();
      expect((await screen.findByRole('alert')).textContent).toBe(
        'The latest data could not be loaded. Check the connection.',
      );
    });
  });
});
