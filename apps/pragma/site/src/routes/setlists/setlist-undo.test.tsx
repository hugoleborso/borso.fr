// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { FailureNotice } from '../../components/organisms/FailureNotice';
import '../../i18n/i18n.setup';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { EMPTY_BAND_ANSWERS } from '../../lib/band/fake-band-server.test-utils';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SetlistEditorPage } from './SetlistEditorPage';

const SETLIST_ID = 'aaaaaaaa-1111-4111-8111-111111111111';
const BREAK_ID = 'pppppppp';
const SETLIST = {
  id: SETLIST_ID,
  name: 'Concert',
  status: 'locked',
  songCount: 3,
  songIds: [],
  sessionIds: [],
  sessionPlaces: [],
};
const TITLES = ['One', 'Two', 'Three'];
const REFUSED_CHANGE = 'The server refused a change.';
const restorationSchema = z.object({ id: z.string(), precedingIds: z.array(z.string()) });

function buildEntry(title: string, position: number) {
  const settings = { energy: null, keyOverride: null, capo: null, notes: '', lineupOverride: null };
  return { id: title, setlistId: SETLIST_ID, songId: `song-${title}`, position, ...settings };
}

function buildSong(title: string) {
  const music = { tonalityStart: null, tonalityEnd: null, durationSeconds: 300, defaultLineup: {} };
  return { id: `song-${title}`, title, artist: 'Band', ...music };
}

type AnswerWrite = (write: Request) => Promise<Response | null>;

function createServer(answerFirst: AnswerWrite) {
  let runningOrder = ['One', 'Two', BREAK_ID, 'Three'];
  const isSong = (id: string): boolean => id !== BREAK_ID;
  const listBreaks = () => {
    const position = runningOrder.indexOf(BREAK_ID);
    return [
      { id: BREAK_ID, setlistId: SETLIST_ID, label: 'Pause', position, songsBefore: position },
    ];
  };
  const listEntries = () =>
    runningOrder.filter(isSong).map((id) => buildEntry(id, runningOrder.indexOf(id)));
  const restore = (id: string, precedingIds: readonly string[]): void => {
    const others = runningOrder.filter((other) => other !== id);
    const index = others.findLastIndex((other) => precedingIds.includes(other)) + 1;
    runningOrder = others.toSpliced(index, 0, id);
  };
  const read = (path: string): Response => {
    if (path === '/api/setlists') return jsonResponse({ setlists: [SETLIST] });
    if (path === '/api/setlists/entries') return jsonResponse({ entries: listEntries() });
    if (path === '/api/setlists/breaks') return jsonResponse({ breaks: listBreaks() });
    if (path === '/api/songs') return jsonResponse({ songs: TITLES.map(buildSong) });
    return jsonResponse(EMPTY_BAND_ANSWERS[path] ?? {});
  };
  const write = async (request: Request): Promise<Response> => {
    if (request.method === 'DELETE') {
      runningOrder = runningOrder.filter((id) => !request.url.endsWith(id));
      return jsonResponse({ ok: true });
    }
    const body: unknown = await request.json();
    if (request.method === 'POST') {
      const { id, precedingIds } = restorationSchema.parse(body);
      restore(id, precedingIds);
      return jsonResponse({ entry: buildEntry(id, runningOrder.indexOf(id)) }, 201);
    }
    return jsonResponse({ error: 'not-stubbed' }, 404);
  };
  return {
    listIds: () => runningOrder,
    handle: async (request: Request): Promise<Response> => {
      if (request.method === 'GET') return read(new URL(request.url).pathname);
      return (await answerFirst(request.clone())) ?? (await write(request));
    },
  };
}

const activeStubs: FetchStub[] = [];

async function openSetlist(server: ReturnType<typeof createServer>) {
  activeStubs.push(stubFetch(server.handle));
  render(
    <BandProvider isSendingChanges client={createIsolatedQueryClient()}>
      <FailureNotice />
      <MemoryRouter initialEntries={[`/setlists/${SETLIST_ID}`]}>
        <Routes>
          <Route path="/setlists/:setlistId" element={<SetlistEditorPage />} />
        </Routes>
      </MemoryRouter>
    </BandProvider>,
  );
  await screen.findByRole('textbox', { name: 'Break label' });
}

async function removeSong(title: string): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: `More for ${title}` }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Remove from the setlist' }));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: `More for ${title}` })).toBeNull(),
  );
}

function readShownItems(): (string | undefined)[] {
  const moreButtons = document.querySelectorAll('[aria-label^="More for"]');
  return [...moreButtons].map((button) =>
    button.getAttribute('aria-label')?.replace('More for ', ''),
  );
}

// @FollowsBlueprint test-component-render
describe('the undo of a song removal', () => {
  afterEach(() => {
    cleanup();
    for (const stub of activeStubs.splice(0)) stub.restore();
  });

  it('puts song and break back in place when an earlier removal is refused after the tap', async () => {
    const refusal = deferred<Response>();
    const server = createServer(async (write) =>
      write.url.endsWith('One') ? await refusal.promise : null,
    );
    await openSetlist(server);
    await removeSong('One');
    await removeSong('Two');

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    refusal.resolve(jsonResponse({ error: 'refused' }, 409));

    await waitFor(() => expect(server.listIds()).toEqual(['One', 'Two', BREAK_ID, 'Three']));
    await waitFor(() => expect(readShownItems()).toEqual(['One', 'Two', 'this break', 'Three']));
  });

  it('puts song and break back after the song whose removal was refused before the tap', async () => {
    const server = createServer(async (write) =>
      write.url.endsWith('One') ? jsonResponse({ error: 'refused' }, 409) : null,
    );
    await openSetlist(server);
    await removeSong('One');
    await removeSong('Two');
    await screen.findByRole('button', { name: 'More for One' });

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(server.listIds()).toEqual(['One', 'Two', BREAK_ID, 'Three']));
    await waitFor(() => expect(readShownItems()).toEqual(['One', 'Two', 'this break', 'Three']));
  });

  it('puts both back in place in one request, before the removal is answered', async () => {
    const answer = deferred<null>();
    const writes = vi.fn();
    const server = createServer(async (write) => {
      writes(write.method);
      return await answer.promise;
    });
    await openSetlist(server);
    await removeSong('Two');

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    answer.resolve(null);

    await waitFor(() => expect(writes.mock.calls).toEqual([['DELETE'], ['POST']]));
    await waitFor(() => expect(server.listIds()).toEqual(['One', 'Two', BREAK_ID, 'Three']));
    await waitFor(() => expect(readShownItems()).toEqual(['One', 'Two', 'this break', 'Three']));
  });

  it('keeps song and break in place when a removal made after the undo is refused', async () => {
    const refusal = deferred<Response>();
    const server = createServer(async (write) =>
      write.url.endsWith('Three') ? await refusal.promise : null,
    );
    await openSetlist(server);
    await removeSong('Two');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await screen.findByRole('button', { name: 'More for Two' });
    await removeSong('Three');

    refusal.resolve(jsonResponse({ error: 'refused' }, 409));

    await waitFor(() => expect(readShownItems()).toEqual(['One', 'Two', 'this break', 'Three']));
    expect(server.listIds()).toEqual(['One', 'Two', BREAK_ID, 'Three']);
  });

  it('takes song and break back when the server refuses the undo', async () => {
    const server = createServer(async (write) =>
      write.method === 'POST' ? jsonResponse({ error: 'refused' }, 409) : null,
    );
    await openSetlist(server);
    await removeSong('Two');

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await screen.findByText(REFUSED_CHANGE);

    await waitFor(() => expect(readShownItems()).toEqual(['One', 'this break', 'Three']));
  });

  it('shows a refused song again and keeps the break where the later removal left it', async () => {
    const refusal = deferred<Response>();
    const pending = deferred<Response>();
    const server = createServer(async (write) =>
      write.url.endsWith('One') ? await refusal.promise : await pending.promise,
    );
    await openSetlist(server);
    await removeSong('One');
    await removeSong('Two');

    refusal.resolve(jsonResponse({ error: 'refused' }, 409));
    await screen.findByText(REFUSED_CHANGE);
    expect(screen.queryByText(/“Two” removed/u)).not.toBeNull();

    expect(readShownItems()).toEqual(['One', 'this break', 'Three']);
  });

  it('puts song and break back, and offers no undo, when the server refuses the removal', async () => {
    const refusal = deferred<Response>();
    await openSetlist(createServer(async () => await refusal.promise));
    await removeSong('One');
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeNull();

    refusal.resolve(jsonResponse({ error: 'refused' }, 409));
    await screen.findByText(REFUSED_CHANGE);

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull());
    await waitFor(() => expect(readShownItems()).toEqual(['One', 'Two', 'this break', 'Three']));
  });
});
