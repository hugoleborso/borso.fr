// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SetlistAudiencePage } from './SetlistAudiencePage';

const SETLIST_ID = 'aaaaaaaa-1111-4111-8111-111111111111';
const PRACTICE_ID = 'bbbbbbbb-1111-4111-8111-111111111111';
const SETLIST = { id: SETLIST_ID, name: 'Main set', sessionIds: [PRACTICE_ID] };
const PRACTICE = { id: PRACTICE_ID, kind: 'practice', date: '2026-12-01T19:00:00.000Z' };

function openAudiencePage(setlists: readonly (typeof SETLIST)[]): FetchStub {
  const stub = stubFetch((request) => {
    const { pathname } = new URL(request.url);
    const [setlist] = setlists;
    if (pathname === '/api/setlists') return Promise.resolve(jsonResponse({ setlists }));
    if (pathname === '/api/sessions') {
      return Promise.resolve(jsonResponse({ sessions: [PRACTICE] }));
    }
    return Promise.resolve(
      setlist === undefined
        ? jsonResponse({ error: 'setlist-not-found' }, 404)
        : jsonResponse({ setlist }),
    );
  });
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <MemoryRouter initialEntries={[`/setlists/${SETLIST_ID}/audience`]}>
        <Routes>
          <Route path="/setlists/:setlistId/audience" element={<SetlistAudiencePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return stub;
}

// @FollowsBlueprint test-component-render
describe('the audience page of a setlist', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('says that no concert plays the setlist, never that no session does', async () => {
    stub = openAudiencePage([SETLIST]);
    expect(await screen.findByText('Attached to no concert')).toBeTruthy();
    expect(screen.queryByText('Attached to no session')).toBeNull();
  });

  it('says only that the setlist cannot be found once it is deleted', async () => {
    stub = openAudiencePage([]);
    expect(await screen.findByText('This setlist cannot be found.')).toBeTruthy();
    expect(screen.queryByText('Attached to no concert')).toBeNull();
  });
});
