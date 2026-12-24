import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SessionSetlistPreviews } from './SessionSetlistPreviews';

const SETLISTS = ['First', 'Second'].map((name) => ({
  id: name,
  name,
  status: 'locked' as const,
  songCount: 0,
  songIds: [],
  sessionIds: ['gig'],
}));

// @FollowsBlueprint test-component-render
describe('SessionSetlistPreviews', () => {
  let stub: FetchStub | null = null;
  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('says a refused detach though the next one is accepted', async () => {
    const refusal = deferred<Response>();
    stub = stubFetch(async (request) => {
      if (request.method === 'GET') return jsonResponse({ entries: [], songs: [], breaks: [] });
      return request.url.includes('First') ? await refusal.promise : jsonResponse({ ok: true });
    });
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <MemoryRouter>
          <SessionSetlistPreviews
            sessionId="gig"
            setlists={SETLISTS}
            isLoading={false}
            isEmpty={false}
            onAttachSetlist={() => undefined}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    for (const position of [0, 1]) {
      const [...menus] = screen.getAllByRole('button', { name: /actions|menu|more/iu });
      const menu = menus[position];
      if (menu !== undefined) fireEvent.click(menu);
      fireEvent.click(await screen.findByRole('menuitem', { name: /detach/iu }));
    }

    refusal.resolve(jsonResponse({}, 500));
    expect((await screen.findByRole('alert')).textContent).toContain('was not detached');
  });
});
