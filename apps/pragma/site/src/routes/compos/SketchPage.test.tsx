// @vitest-environment jsdom
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { onlineManager } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { sketchKeys } from '../../lib/queries/sketches.queries';
import { SketchPage } from './SketchPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';

const COMPOSITION_ID = '11111111-1111-4111-8111-111111111111';
const SONG_ID = '22222222-2222-4222-8222-222222222222';
const SERVER_ERROR_STATUS = 503;
const SIGNED_IN = { memberId: 'member-1', firstName: 'Ada', calendarFeeds: [] };

function compositionWith(songId: string | null) {
  return {
    id: COMPOSITION_ID,
    title: 'Avignon Nice',
    songId,
    createdAt: '2026-11-13T10:00:00.000Z',
  };
}

function answerApi(songId: string | null, catalogueStatus: number) {
  return (request: Request): Promise<Response> => {
    const { pathname } = new URL(request.url);
    if (pathname === `/api/sketches/${COMPOSITION_ID}`) {
      return Promise.resolve(
        jsonResponse({ sketch: { composition: compositionWith(songId), lanes: [], clips: [] } }),
      );
    }
    if (pathname === '/api/me') return Promise.resolve(jsonResponse(SIGNED_IN));
    if (pathname === '/api/inspirations') {
      return Promise.resolve(jsonResponse({ inspirations: [] }));
    }
    if (pathname === `/api/compositions/${COMPOSITION_ID}/catalogue`) {
      return Promise.resolve(jsonResponse({ error: 'unavailable' }, catalogueStatus));
    }
    return Promise.resolve(new Response(null, { status: 404 }));
  };
}

function renderSketchPage(
  queryClient = createIsolatedQueryClient(),
): ReturnType<typeof createIsolatedQueryClient> {
  render(
    <BandProvider client={queryClient}>
      <FailureNotice />
      <MemoryRouter initialEntries={[`/compos/${COMPOSITION_ID}/sketch`]}>
        <Routes>
          <Route path="/compos/:compositionId/sketch" element={<SketchPage />} />
        </Routes>
      </MemoryRouter>
    </BandProvider>,
  );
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
    stub = stubFetch(answerApi(null, SERVER_ERROR_STATUS));
    renderSketchPage();

    expect(await screen.findByRole('button', { name: 'Add to catalogue' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Open the song' })).toBeNull();
    expect(screen.queryByText('In the catalogue')).toBeNull();
  });

  it('opens the catalogue song instead once a song links the composition', async () => {
    stub = stubFetch(answerApi(SONG_ID, SERVER_ERROR_STATUS));
    renderSketchPage();

    const songLink = await screen.findByRole('link', { name: 'Open the song' });
    expect(songLink.getAttribute('href')).toBe(`/catalog/${SONG_ID}`);
    expect(screen.queryByRole('button', { name: 'Add to catalogue' })).toBeNull();
    expect(screen.getByText('In the catalogue')).toBeTruthy();
  });

  it('says the composition was not added when the catalogue write fails, and lets the member try again', async () => {
    stub = stubFetch(answerApi(null, SERVER_ERROR_STATUS));
    renderSketchPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add to catalogue' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The change could not be saved. Try again.',
    );
    expect(screen.getByRole('button', { name: 'Add to catalogue' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it("opens the song once another member's catalogue links the composition, after a failed add", async () => {
    let songId: string | null = null;
    stub = stubFetch((request) => answerApi(songId, SERVER_ERROR_STATUS)(request));
    const queryClient = renderSketchPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add to catalogue' }));
    await screen.findByRole('alert');

    songId = SONG_ID;
    await queryClient.invalidateQueries({ queryKey: sketchKeys.all });

    expect(await screen.findByRole('link', { name: 'Open the song' })).toBeTruthy();
  });

  it('places a new inspiration on its lane even when the member leaves before the server answers', async () => {
    HTMLDialogElement.prototype.showModal = () => undefined;
    vi.stubGlobal('YT', { Player: SilentPlayer });
    const creation = deferred<Response>();
    const clipPaths: string[] = [];
    const lane = { id: 'lane-1', name: 'Voice', position: 0 };
    stub = stubFetch(async (request) => {
      const { pathname } = new URL(request.url);
      if (request.method === 'GET') {
        return pathname === `/api/sketches/${COMPOSITION_ID}`
          ? jsonResponse({
              sketch: { composition: compositionWith(null), lanes: [lane], clips: [] },
            })
          : answerApi(null, SERVER_ERROR_STATUS)(request);
      }
      if (pathname === '/api/inspirations') return await creation.promise;
      clipPaths.push(pathname);
      return jsonResponse({}, 201);
    });
    renderSketchPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add a clip to Voice' }));
    fireEvent.click(await screen.findByRole('button', { name: 'New inspiration' }));
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Naima' } });
    fireEvent.change(screen.getByLabelText('YouTube link'), {
      target: { value: 'https://youtu.be/dQw4w9WgXcQ' },
    });
    fireEvent.change(screen.getByLabelText(/^End/), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(stub?.calls.some((request) => request.method === 'POST')).toBe(true),
    );
    cleanup();
    creation.resolve(jsonResponse({ inspiration: { id: 'inspiration-1' } }, 201));
    await waitFor(() => expect(clipPaths).toHaveLength(1));
    expect(clipPaths[0]).toContain('/clips');
    vi.unstubAllGlobals();
  });

  describe('with no network', () => {
    beforeEach(() => onlineManager.setOnline(false));
    afterEach(() => onlineManager.setOnline(true));

    it('opens a composition it holds, and says that the library of its clips could not be loaded', async () => {
      const queryClient = createIsolatedQueryClient();
      const clip = { id: 'clip-1', laneId: 'lane-1', inspirationId: 'unread', offsetSeconds: 0 };
      queryClient.setQueryData(sketchKeys.detail(COMPOSITION_ID), {
        sketch: { composition: compositionWith(null), lanes: [], clips: [clip] },
      });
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
