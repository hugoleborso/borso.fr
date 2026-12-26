// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SetlistVotePage } from './SetlistVotePage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { EMPTY_BAND_ANSWERS } from '../../lib/band/fake-band-server.test-utils';

const SETLIST_ID = 'aaaaaaaa-1111-4111-8111-111111111111';
const SONGS = ['Take Five', 'So What'].map((title, index) => ({
  id: `song-${String(index)}`,
  title,
  artist: 'Quartet',
  sourceTracks: [],
  deezerAlbumId: null,
  createdAt: '2026-10-01T00:00:00.000Z',
}));
const SETLIST = {
  id: SETLIST_ID,
  name: 'Concert',
  status: 'voting',
  songCount: 0,
  songIds: [],
  sessionIds: [],
  sessionPlaces: [],
  targetSongCount: 1,
};
const VOTE = {
  setlistId: SETLIST_ID,
  memberId: 'member-1',
  songId: 'song-0',
  points: 3,
  updatedAt: '2026-10-02T00:00:00.000Z',
};

function answerVoteApi(request: Request): Response {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/setlists/votes') return jsonResponse({ votes: [VOTE] });
  if (pathname === '/api/setlists') return jsonResponse({ setlists: [SETLIST] });
  if (pathname === '/api/songs') return jsonResponse({ songs: SONGS });
  if (pathname === '/api/members') return jsonResponse({ members: [] });
  if (pathname === '/api/me') return jsonResponse({ memberId: 'member-1', firstName: 'Hugo' });
  return jsonResponse(EMPTY_BAND_ANSWERS[pathname] ?? {});
}

async function openVotePage(): Promise<HTMLElement> {
  render(
    <BandProvider client={createIsolatedQueryClient()}>
      <MemoryRouter initialEntries={[`/setlists/${SETLIST_ID}/vote`]}>
        <Routes>
          <Route path="/setlists/:setlistId/vote" element={<SetlistVotePage />} />
        </Routes>
      </MemoryRouter>
    </BandProvider>,
  );
  await screen.findByRole('tab', { name: 'My vote' });
  await screen.findByText('Take Five');
  return screen.getByRole('banner');
}

// @FollowsBlueprint test-component-render
describe('the setlist vote page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch((request) => Promise.resolve(answerVoteApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('pins the tabs, the points left and the mode over the list, without the target', async () => {
    const header = await openVotePage();
    expect(within(header).getAllByRole('tab')).toHaveLength(4);
    expect(within(header).getByText('Points left')).toBeTruthy();
    expect(screen.queryByLabelText('How many songs?')).toBeNull();
  });

  it('sets the number of songs above the ranking it cuts', async () => {
    const header = await openVotePage();
    fireEvent.click(screen.getByRole('tab', { name: 'Results' }));
    expect(within(header).getByLabelText('How many songs?')).toBeTruthy();
    expect(within(header).queryByText('Points left')).toBeNull();
  });

  it('shows the card alone in swipe mode', async () => {
    await openVotePage();
    fireEvent.click(screen.getByRole('tab', { name: 'Swipe' }));
    expect(screen.getByRole('group', { name: 'Song to score' })).toBeTruthy();
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('closes on the two lists of the proposal, with no ranking under them', async () => {
    await openVotePage();
    fireEvent.click(screen.getByRole('button', { name: 'Close the vote' }));
    expect(await screen.findByRole('tab', { name: 'Kept (1)' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Left out (1)' })).toBeTruthy();
    expect(screen.getAllByRole('list')).toHaveLength(1);
  });
});
