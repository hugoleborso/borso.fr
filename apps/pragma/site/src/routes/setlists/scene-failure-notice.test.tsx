// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { FailureNotice } from '../../components/organisms/FailureNotice';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SongScenePage } from '../catalog/SongScenePage';
import { SetlistScenePage } from './SetlistScenePage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { EMPTY_BAND_ANSWERS } from '../../lib/band/fake-band-server.test-utils';

const WRITE_FAILED = 'The change could not be saved. Try again.';
const SONG = {
  id: 'song-1',
  title: 'Naima',
  artist: 'John Coltrane',
  tonalityStart: null,
  tonalityEnd: null,
  baseEnergy: null,
  durationSeconds: null,
  defaultLineup: {},
  charts: [{ kind: 'chordpro', text: '[Cm]Ah', instrumentIds: [], label: null }],
  structureNotes: '',
  gimmickNotes: '',
  notes: '',
};
const ENTRY = {
  id: 'entry-1',
  setlistId: 'set-1',
  songId: SONG.id,
  position: 0,
  energy: null,
  keyOverride: null,
  lineupOverride: null,
  notes: '',
};
const BODY_BY_PATH: Readonly<Record<string, object>> = {
  ...EMPTY_BAND_ANSWERS,
  '/api/setlists': {
    setlists: [
      { id: 'set-1', name: 'Concert', status: 'locked', sessionIds: [], sessionPlaces: [] },
    ],
  },
  '/api/setlists/entries': { entries: [ENTRY] },
  '/api/songs': { songs: [SONG] },
  '/api/members': { members: [] },
  '/api/instruments': { instruments: [] },
  '/api/transition-comments': { comments: [] },
  '/api/me': { memberId: 'member-1', firstName: 'Ada' },
};

// @FollowsBlueprint test-jsdom-gap-stub
function stubModalMissingFromJsdom(): void {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: function showModal(this: HTMLDialogElement): void {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: () => undefined,
  });
}

// @FollowsBlueprint test-component-render
describe('the failure notice over a scene, which is a modal dialog', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stubModalMissingFromJsdom();
    stub = stubFetch((request) =>
      Promise.resolve(jsonResponse(BODY_BY_PATH[new URL(request.url).pathname] ?? {})),
    );
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it.each([
    ['a setlist', '/set-1', '/:setlistId', <SetlistScenePage key="setlist" />],
    ['a song', '/song-1', '/:songId', <SongScenePage key="song" />],
  ])('is inside the dialog of %s, once', async (_case, address, path, page) => {
    const client = createIsolatedQueryClient();
    render(
      <BandProvider client={client}>
        <FailureNotice />
        <MemoryRouter initialEntries={[address]}>
          <Routes>
            <Route path={path} element={page} />
          </Routes>
        </MemoryRouter>
      </BandProvider>,
    );
    const scene = await screen.findByRole('dialog');
    await within(scene).findAllByText('Naima');
    const refused = client.getMutationCache().build(client, {
      mutationFn: () => Promise.reject(new Error('save 422')),
    });
    act(() => void refused.execute(undefined).catch(() => undefined));
    await waitFor(() => expect(within(scene).getAllByRole('alert')).toHaveLength(1));
    expect(within(scene).getByRole('alert').textContent).toBe(WRITE_FAILED);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });
});
